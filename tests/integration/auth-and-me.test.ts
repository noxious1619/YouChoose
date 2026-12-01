import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Database } from "@/types/database";

vi.mock("server-only", () => ({}));

let currentMockServerClient: SupabaseClient<Database> | null = null;

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => {
    if (!currentMockServerClient) {
      throw new Error("currentMockServerClient must be set before calling route handler.");
    }
    return currentMockServerClient;
  }),
}));

import {
  DELETE as deleteMeRoute,
  GET as getMeRoute,
  PATCH as patchMeRoute,
} from "@/app/api/v1/me/route";
import { SYSTEM_TAG_IDS } from "@/lib/constants";

function loadLocalEnv(): void {
  const envPath = path.resolve(import.meta.dirname, "../../.env.local");
  if (!existsSync(envPath)) return;

  const lines = readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const value = line.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadLocalEnv();

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

if (!SUPABASE_URL || !PUBLISHABLE_KEY || !SECRET_KEY) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, or SUPABASE_SECRET_KEY for integration tests.",
  );
}

const VALID_1X1_PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x60, 0x00, 0x00, 0x00,
  0x02, 0x00, 0x01, 0xe5, 0x27, 0xde, 0xfc, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

type TypedClient = SupabaseClient<Database>;

interface TestUser {
  id: string;
  email: string;
  client: TypedClient;
}

function makeAdminClient(): TypedClient {
  return createClient<Database>(SUPABASE_URL!, SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function makeAnonClient(): TypedClient {
  return createClient<Database>(SUPABASE_URL!, PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function createSignedInUser(
  admin: TypedClient,
  label: string,
  name?: string,
): Promise<TestUser> {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `phase3-${label}-${unique}@example.com`;
  const password = "TestPassword123!";

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: name ? { full_name: name } : undefined,
  });
  if (createError || !created.user) {
    throw new Error(`Failed creating user ${label}: ${createError?.message ?? "unknown"}`);
  }

  const probe = makeAnonClient();
  const { data: signedIn, error: signInError } = await probe.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError || !signedIn.session) {
    throw new Error(`Failed signing in user ${label}: ${signInError?.message ?? "unknown"}`);
  }

  const userClient = createClient<Database>(SUPABASE_URL!, PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${signedIn.session.access_token}`,
      },
    },
  });

  return {
    id: created.user.id,
    email,
    client: userClient,
  };
}

describe("Phase 3: /api/v1/me, auth gates, and AC-ISO-04 recursive deletion", () => {
  const admin = makeAdminClient();
  let userA: TestUser;
  let userB: TestUser;
  let userADeleted = false;

  beforeAll(async () => {
    userA = await createSignedInUser(admin, "a", "Ananya");
    userB = await createSignedInUser(admin, "b", "Bharat");
  });

  afterAll(async () => {
    if (!userADeleted && userA) {
      await admin.auth.admin.deleteUser(userA.id);
    }
    if (userB) {
      await admin.storage.from("dish-images").remove([`${userB.id}/dish-b/photo.png`]);
      await admin.auth.admin.deleteUser(userB.id);
    }
  });

  it("rejects unauthenticated GET /api/v1/me with 401 and foreign Origin PATCH with 403", async () => {
    currentMockServerClient = makeAnonClient();
    const unauthRes = await getMeRoute(new NextRequest("http://localhost:3000/api/v1/me"));
    expect(unauthRes.status).toBe(401);
    expect(((await unauthRes.json()) as { error: { code: string } }).error.code).toBe(
      "UNAUTHENTICATED",
    );

    currentMockServerClient = userA.client;
    const badOriginRes = await patchMeRoute(
      new NextRequest("http://localhost:3000/api/v1/me", {
        method: "PATCH",
        headers: { origin: "https://evil.example", "content-type": "application/json" },
        body: JSON.stringify({ displayName: "Malicious" }),
      }),
    );
    expect(badOriginRes.status).toBe(403);
    expect(((await badOriginRes.json()) as { error: { code: string } }).error.code).toBe(
      "BAD_ORIGIN",
    );
  });

  it("reads and updates User A profile cleanly via GET and PATCH /api/v1/me", async () => {
    currentMockServerClient = userA.client;

    const getRes = await getMeRoute(new NextRequest("http://localhost:3000/api/v1/me"));
    expect(getRes.status).toBe(200);
    const getPayload = (await getRes.json()) as {
      data: { id: string; email: string; displayName: string | null; provider: string };
    };
    expect(getPayload.data).toEqual({
      id: userA.id,
      email: userA.email,
      displayName: "Ananya",
      provider: "email",
    });

    const patchRes = await patchMeRoute(
      new NextRequest("http://localhost:3000/api/v1/me", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ displayName: "Chef Ananya", extraKey: "ignored" }),
      }),
    );
    expect(patchRes.status).toBe(200);
    const patchPayload = (await patchRes.json()) as {
      data: { displayName: string | null };
    };
    expect(patchPayload.data.displayName).toBe("Chef Ananya");

    // Empty string clears displayName back to null (03 §6.1)
    const clearRes = await patchMeRoute(
      new NextRequest("http://localhost:3000/api/v1/me", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ displayName: "   " }),
      }),
    );
    expect(clearRes.status).toBe(200);
    const clearPayload = (await clearRes.json()) as { data: { displayName: string | null } };
    expect(clearPayload.data.displayName).toBeNull();
  });

  it("AC-ISO-04: DELETE /api/v1/me recursively purges nested dish-images and cascades User A without touching User B", async () => {
    // Seed User A dishes + two nested folders in dish-images
    const { data: dishA1, error: dErr1 } = await userA.client.rpc("save_dish", {
      p_name: "A Dish 1",
      p_name_normalized: "a dish 1",
      p_tag_ids: [SYSTEM_TAG_IDS.LIGHT_MEAL],
      p_ingredients: [{ name: "Salt", nameNormalized: "salt", quantity: 1, unit: "pinch" }],
    });
    expect(dErr1).toBeNull();
    const { data: dishA2, error: dErr2 } = await userA.client.rpc("save_dish", {
      p_name: "A Dish 2",
      p_name_normalized: "a dish 2",
      p_tag_ids: [SYSTEM_TAG_IDS.HEAVY_MEAL],
      p_ingredients: [{ name: "Water", nameNormalized: "water", quantity: 250, unit: "ml" }],
    });
    expect(dErr2).toBeNull();

    // Seed User B dish + photo
    const { error: dErrB } = await userB.client.rpc("save_dish", {
      p_name: "B Protected Dish",
      p_name_normalized: "b protected dish",
      p_tag_ids: [SYSTEM_TAG_IDS.LIGHT_MEAL],
      p_ingredients: [{ name: "Rice", nameNormalized: "rice", quantity: 100, unit: "g" }],
    });
    expect(dErrB).toBeNull();

    const pathA1 = `${userA.id}/${dishA1}/one.png`;
    const pathA2 = `${userA.id}/${dishA2}/two.png`;
    const pathB = `${userB.id}/dish-b/photo.png`;

    expect(
      (
        await userA.client.storage
          .from("dish-images")
          .upload(pathA1, VALID_1X1_PNG, { contentType: "image/png" })
      ).error,
    ).toBeNull();
    expect(
      (
        await userA.client.storage
          .from("dish-images")
          .upload(pathA2, VALID_1X1_PNG, { contentType: "image/png" })
      ).error,
    ).toBeNull();
    expect(
      (
        await userB.client.storage
          .from("dish-images")
          .upload(pathB, VALID_1X1_PNG, { contentType: "image/png" })
      ).error,
    ).toBeNull();

    currentMockServerClient = userA.client;
    const deleteRes = await deleteMeRoute(
      new NextRequest("http://localhost:3000/api/v1/me", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: "DELETE" }),
      }),
    );
    expect(deleteRes.status).toBe(204);
    userADeleted = true;

    // Verify User A auth user, profile, dishes, and ALL nested storage files are removed
    const { data: userLookup } = await admin.auth.admin.getUserById(userA.id);
    expect(userLookup.user).toBeNull();

    const { data: aDishes } = await admin.from("dishes").select("id").eq("user_id", userA.id);
    expect(aDishes).toEqual([]);

    const { data: remainingRootFolders } = await admin.storage.from("dish-images").list(userA.id);
    expect(remainingRootFolders).toEqual([]);

    const { data: signedA1 } = await admin.storage.from("dish-images").createSignedUrl(pathA1, 60);
    expect(signedA1).toBeNull();

    // Verify User B remains intact
    const { data: bProfile } = await admin
      .from("profiles")
      .select("display_name")
      .eq("id", userB.id)
      .single();
    expect(bProfile?.display_name).toBe("Bharat");

    const { data: bDishes } = await admin.from("dishes").select("id").eq("user_id", userB.id);
    expect(bDishes).toHaveLength(1);

    const { data: signedB } = await admin.storage.from("dish-images").createSignedUrl(pathB, 60);
    expect(signedB?.signedUrl).toBeTruthy();
  });
});
