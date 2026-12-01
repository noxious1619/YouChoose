import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Database } from "@/types/database";

let currentMockServerClient: SupabaseClient<Database> | null = null;

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => {
    if (!currentMockServerClient) {
      throw new Error("currentMockServerClient must be set before calling route handler.");
    }
    return currentMockServerClient;
  }),
}));

import { DELETE as deleteTagRoute, PATCH as patchTagRoute } from "@/app/api/v1/tags/[id]/route";
import { GET as getTagsRoute, POST as postTagRoute } from "@/app/api/v1/tags/route";
import {
  DELETE as deleteTemplateRoute,
  GET as getTemplateRoute,
  PUT as putTemplateRoute,
} from "@/app/api/v1/templates/[id]/route";
import { GET as getTemplatesRoute, POST as postTemplateRoute } from "@/app/api/v1/templates/route";
import { LIMITS, SYSTEM_TAG_IDS } from "@/lib/constants";
import type { TagDTO, TemplateDTO } from "@/types/api";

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
  throw new Error("Missing Supabase env vars for Phase 4 integration tests.");
}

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

async function createSignedInUser(admin: TypedClient, label: string): Promise<TestUser> {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `phase4-${label}-${unique}@example.com`;
  const password = "TestPassword123!";

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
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

describe("Phase 4: Tags & Templates APIs, isolation, limits, and RPCs", () => {
  const admin = makeAdminClient();
  let userA: TestUser;
  let userB: TestUser;

  beforeAll(async () => {
    userA = await createSignedInUser(admin, "a");
    userB = await createSignedInUser(admin, "b");
  });

  afterAll(async () => {
    if (userA) await admin.auth.admin.deleteUser(userA.id);
    if (userB) await admin.auth.admin.deleteUser(userB.id);
  });

  it("enforces 401 unauthenticated and 403 BAD_ORIGIN on tags & templates routes", async () => {
    currentMockServerClient = makeAnonClient();
    expect((await getTagsRoute(new NextRequest("http://localhost:3000/api/v1/tags"))).status).toBe(
      401,
    );
    expect(
      (await getTemplatesRoute(new NextRequest("http://localhost:3000/api/v1/templates"))).status,
    ).toBe(401);

    currentMockServerClient = userA.client;
    const badTagOrigin = await postTagRoute(
      new NextRequest("http://localhost:3000/api/v1/tags", {
        method: "POST",
        headers: { origin: "https://evil.example", "content-type": "application/json" },
        body: JSON.stringify({ name: "Quick", color: "leaf" }),
      }),
    );
    expect(badTagOrigin.status).toBe(403);
    expect(((await badTagOrigin.json()) as { error: { code: string } }).error.code).toBe(
      "BAD_ORIGIN",
    );

    const badTplOrigin = await putTemplateRoute(
      new NextRequest(
        "http://localhost:3000/api/v1/templates/00000000-0000-4000-8000-000000000001",
        {
          method: "PUT",
          headers: { origin: "https://evil.example", "content-type": "application/json" },
          body: JSON.stringify({
            name: "Bad Origin",
            isDefault: false,
            tagIds: [SYSTEM_TAG_IDS.LIGHT_MEAL],
          }),
        },
      ),
      { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000001" }) },
    );
    expect(badTplOrigin.status).toBe(403);
  });

  it("AC-TAG-01..05: enforces system tag immutability, collisions, 30-tag cap, template block, and plan snapshot preservation", async () => {
    currentMockServerClient = userA.client;

    // 1. GET /tags returns exact 6 system tags in system_rank order
    const listRes = await getTagsRoute(new NextRequest("http://localhost:3000/api/v1/tags"));
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { data: TagDTO[] };
    expect(listJson.data.map((t) => t.name)).toEqual([
      "Heavy Meal",
      "Light Meal",
      "Heavy Snack",
      "Light Snack",
      "Shake",
      "Juice",
    ]);
    expect(listJson.data.every((t) => t.isSystem && t.dishCount === 0)).toBe(true);

    // 2. Rejects editing or deleting system tags (403 SYSTEM_TAG_IMMUTABLE)
    const patchSys = await patchTagRoute(
      new NextRequest(`http://localhost:3000/api/v1/tags/${SYSTEM_TAG_IDS.HEAVY_MEAL}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Dinner" }),
      }),
      { params: Promise.resolve({ id: SYSTEM_TAG_IDS.HEAVY_MEAL }) },
    );
    expect(patchSys.status).toBe(403);
    expect(((await patchSys.json()) as { error: { code: string } }).error.code).toBe(
      "SYSTEM_TAG_IMMUTABLE",
    );

    const delSys = await deleteTagRoute(
      new NextRequest(`http://localhost:3000/api/v1/tags/${SYSTEM_TAG_IDS.SHAKE}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: SYSTEM_TAG_IDS.SHAKE }) },
    );
    expect(delSys.status).toBe(403);

    // 3. Rejects system-tag name collision (case/whitespace insensitive)
    const collideSys = await postTagRoute(
      new NextRequest("http://localhost:3000/api/v1/tags", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "  heavy   meal ", color: "sun" }),
      }),
    );
    expect(collideSys.status).toBe(409);
    expect(((await collideSys.json()) as { error: { code: string } }).error.code).toBe(
      "TAG_NAME_TAKEN",
    );

    // 4. Creates custom tag, blocks User A duplicate, isolates from User B (404), allows User B same name
    const createRes = await postTagRoute(
      new NextRequest("http://localhost:3000/api/v1/tags", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Breakfast", color: "teal" }),
      }),
    );
    expect(createRes.status).toBe(201);
    const breakfastTag = ((await createRes.json()) as { data: TagDTO }).data;
    expect(breakfastTag.name).toBe("Breakfast");
    expect(breakfastTag.isSystem).toBe(false);

    const dupOwn = await postTagRoute(
      new NextRequest("http://localhost:3000/api/v1/tags", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "BREAKFAST", color: "grape" }),
      }),
    );
    expect(dupOwn.status).toBe(409);

    currentMockServerClient = userB.client;
    expect(
      (
        await patchTagRoute(
          new NextRequest(`http://localhost:3000/api/v1/tags/${breakfastTag.id}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name: "Stolen" }),
          }),
          { params: Promise.resolve({ id: breakfastTag.id }) },
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await deleteTagRoute(
          new NextRequest(`http://localhost:3000/api/v1/tags/${breakfastTag.id}`, {
            method: "DELETE",
          }),
          { params: Promise.resolve({ id: breakfastTag.id }) },
        )
      ).status,
    ).toBe(404);

    // User B creating same custom name succeeds
    const userBCreate = await postTagRoute(
      new NextRequest("http://localhost:3000/api/v1/tags", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Breakfast", color: "sun" }),
      }),
    );
    expect(userBCreate.status).toBe(201);

    // 5. Attach Breakfast to a dish, a plan slot, and a template -> delete blocked by template first
    currentMockServerClient = userA.client;
    const { data: dishId, error: dishErr } = await userA.client.rpc("save_dish", {
      p_name: "Poha",
      p_name_normalized: "poha",
      p_tag_ids: [breakfastTag.id],
      p_ingredients: [
        { name: "Flattened rice", nameNormalized: "flattened rice", quantity: 100, unit: "g" },
      ],
    });
    expect(dishErr).toBeNull();

    const tplCreateRes = await postTemplateRoute(
      new NextRequest("http://localhost:3000/api/v1/templates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Morning Routine",
          isDefault: false,
          tagIds: [breakfastTag.id, SYSTEM_TAG_IDS.HEAVY_MEAL],
        }),
      }),
    );
    expect(tplCreateRes.status).toBe(201);
    const morningTpl = ((await tplCreateRes.json()) as { data: TemplateDTO }).data;

    const { data: planId, error: planErr } = await userA.client.rpc("create_meal_plan", {
      p_plan: {
        name: "Test Plan",
        timeframe: "day",
        numDays: 1,
        startDate: "2026-12-01",
        peopleCount: 1,
        templateId: morningTpl.id,
        seed: 123,
      },
      p_slots: [
        {
          dayIndex: 0,
          position: 0,
          tagId: breakfastTag.id,
          tagName: breakfastTag.name,
          dishId,
        },
      ],
    });
    expect(planErr).toBeNull();

    // Check dishCount reflects attached dish
    const tagsWithCount = (
      (await (await getTagsRoute(new NextRequest("http://localhost:3000/api/v1/tags"))).json()) as {
        data: TagDTO[];
      }
    ).data;
    expect(tagsWithCount.find((t) => t.id === breakfastTag.id)?.dishCount).toBe(1);

    // Delete blocked by template -> 409 TAG_IN_USE_BY_TEMPLATE with templates array
    const blockedDel = await deleteTagRoute(
      new NextRequest(`http://localhost:3000/api/v1/tags/${breakfastTag.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: breakfastTag.id }) },
    );
    expect(blockedDel.status).toBe(409);
    const blockedJson = (await blockedDel.json()) as {
      error: { code: string; details: { templates: Array<{ id: string; name: string }> } };
    };
    expect(blockedJson.error.code).toBe("TAG_IN_USE_BY_TEMPLATE");
    expect(blockedJson.error.details.templates).toEqual([
      { id: morningTpl.id, name: "Morning Routine" },
    ]);

    // Remove tag from template via PUT, then tag delete succeeds + cascades dish_tags + preserves plan slot snapshot
    const updateTpl = await putTemplateRoute(
      new NextRequest(`http://localhost:3000/api/v1/templates/${morningTpl.id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Morning Routine",
          isDefault: false,
          tagIds: [SYSTEM_TAG_IDS.LIGHT_MEAL],
        }),
      }),
      { params: Promise.resolve({ id: morningTpl.id }) },
    );
    expect(updateTpl.status).toBe(200);

    const allowedDel = await deleteTagRoute(
      new NextRequest(`http://localhost:3000/api/v1/tags/${breakfastTag.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: breakfastTag.id }) },
    );
    expect(allowedDel.status).toBe(204);

    const { data: planSlots } = await userA.client
      .from("meal_plan_slots")
      .select("tag_id, tag_name")
      .eq("plan_id", planId!);
    expect(planSlots).toEqual([{ tag_id: null, tag_name: "Breakfast" }]);

    const { data: remainingDishTags } = await userA.client
      .from("dish_tags")
      .select("tag_id")
      .eq("dish_id", dishId!);
    expect(remainingDishTags).toEqual([]);

    // 6. Enforce 30 custom-tag limit
    for (let i = 1; i <= LIMITS.CUSTOM_TAGS_PER_USER_MAX; i += 1) {
      const res = await postTagRoute(
        new NextRequest("http://localhost:3000/api/v1/tags", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: `Custom ${i}`, color: "leaf" }),
        }),
      );
      expect(res.status).toBe(201);
    }

    const overCap = await postTagRoute(
      new NextRequest("http://localhost:3000/api/v1/tags", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Overflow Tag", color: "leaf" }),
      }),
    );
    expect(overCap.status).toBe(422);
    expect(((await overCap.json()) as { error: { code: string } }).error.code).toBe(
      "LIMIT_REACHED",
    );
  });

  it("AC-TPL-01..04: enforces template CRUD, foreign tag rejection, 10-cap, default switching, and 0-template delete", async () => {
    currentMockServerClient = userB.client;

    // 1. User B starts with starter "Standard day" default template
    const initialRes = await getTemplatesRoute(
      new NextRequest("http://localhost:3000/api/v1/templates"),
    );
    expect(initialRes.status).toBe(200);
    const initialList = ((await initialRes.json()) as { data: TemplateDTO[] }).data;
    expect(initialList).toHaveLength(1);
    expect(initialList[0]?.name).toBe("Standard day");
    expect(initialList[0]?.isDefault).toBe(true);

    // 2. Reject duplicate name (409) and foreign/invalid tagId (422 INVALID_REFERENCE)
    const dupRes = await postTemplateRoute(
      new NextRequest("http://localhost:3000/api/v1/templates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "  STANDARD  day ",
          isDefault: false,
          tagIds: [SYSTEM_TAG_IDS.LIGHT_MEAL],
        }),
      }),
    );
    expect(dupRes.status).toBe(409);
    expect(((await dupRes.json()) as { error: { code: string } }).error.code).toBe(
      "TEMPLATE_NAME_TAKEN",
    );

    const badRefRes = await postTemplateRoute(
      new NextRequest("http://localhost:3000/api/v1/templates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Bad Ref",
          isDefault: false,
          tagIds: ["00000000-0000-4000-8000-999999999999"],
        }),
      }),
    );
    expect(badRefRes.status).toBe(422);
    expect(((await badRefRes.json()) as { error: { code: string } }).error.code).toBe(
      "INVALID_REFERENCE",
    );

    // 3. Create 9 more templates (total = 10), then 11th hits 422 LIMIT_REACHED
    const createdIds: string[] = [];
    for (let i = 2; i <= LIMITS.TEMPLATES_PER_USER_MAX; i += 1) {
      const res = await postTemplateRoute(
        new NextRequest("http://localhost:3000/api/v1/templates", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: `Template ${i}`,
            isDefault: i === LIMITS.TEMPLATES_PER_USER_MAX,
            tagIds: [SYSTEM_TAG_IDS.LIGHT_MEAL, SYSTEM_TAG_IDS.SHAKE, SYSTEM_TAG_IDS.SHAKE],
          }),
        }),
      );
      expect(res.status).toBe(201);
      const tpl = ((await res.json()) as { data: TemplateDTO }).data;
      createdIds.push(tpl.id);
    }

    const overflowTpl = await postTemplateRoute(
      new NextRequest("http://localhost:3000/api/v1/templates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Overflow Template",
          isDefault: false,
          tagIds: [SYSTEM_TAG_IDS.JUICE],
        }),
      }),
    );
    expect(overflowTpl.status).toBe(422);
    expect(((await overflowTpl.json()) as { error: { code: string } }).error.code).toBe(
      "LIMIT_REACHED",
    );

    // 4. User A reading/updating/deleting User B's template returns 404
    const targetId = createdIds[createdIds.length - 1]!;
    currentMockServerClient = userA.client;
    expect(
      (
        await getTemplateRoute(
          new NextRequest(`http://localhost:3000/api/v1/templates/${targetId}`),
          {
            params: Promise.resolve({ id: targetId }),
          },
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await deleteTemplateRoute(
          new NextRequest(`http://localhost:3000/api/v1/templates/${targetId}`, {
            method: "DELETE",
          }),
          { params: Promise.resolve({ id: targetId }) },
        )
      ).status,
    ).toBe(404);

    // 5. Delete current default template -> promotes newest remaining template to default
    currentMockServerClient = userB.client;
    const delDefaultRes = await deleteTemplateRoute(
      new NextRequest(`http://localhost:3000/api/v1/templates/${targetId}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: targetId }) },
    );
    expect(delDefaultRes.status).toBe(204);

    const afterDefaultDelete = (
      (await (
        await getTemplatesRoute(new NextRequest("http://localhost:3000/api/v1/templates"))
      ).json()) as { data: TemplateDTO[] }
    ).data;
    expect(afterDefaultDelete).toHaveLength(9);
    expect(afterDefaultDelete.filter((t) => t.isDefault)).toHaveLength(1);
    expect(afterDefaultDelete[0]?.isDefault).toBe(true);

    // 6. Delete ALL remaining templates down to 0 (no artificial last-template block)
    for (const tpl of afterDefaultDelete) {
      const del = await deleteTemplateRoute(
        new NextRequest(`http://localhost:3000/api/v1/templates/${tpl.id}`, {
          method: "DELETE",
        }),
        { params: Promise.resolve({ id: tpl.id }) },
      );
      expect(del.status).toBe(204);
    }

    const emptyList = (
      (await (
        await getTemplatesRoute(new NextRequest("http://localhost:3000/api/v1/templates"))
      ).json()) as { data: TemplateDTO[] }
    ).data;
    expect(emptyList).toEqual([]);
  });
});
