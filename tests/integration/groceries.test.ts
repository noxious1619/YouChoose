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

import { POST as postDishRoute } from "@/app/api/v1/dishes/route";
import { DELETE as deleteMeRoute } from "@/app/api/v1/me/route";
import { PUT as putCheckedGroceryRoute } from "@/app/api/v1/plans/[id]/grocery/checked/route";
import { GET as getPlanGroceryRoute } from "@/app/api/v1/plans/[id]/grocery/route";
import { DELETE as deletePlanRoute, PATCH as patchPlanRoute } from "@/app/api/v1/plans/[id]/route";
import {
  DELETE as deleteSlotRoute,
  PATCH as patchSlotRoute,
} from "@/app/api/v1/plans/[id]/slots/[slotId]/route";
import { POST as generatePlanRoute } from "@/app/api/v1/plans/generate/route";
import { POST as postTemplateRoute } from "@/app/api/v1/templates/route";
import { SYSTEM_TAG_IDS } from "@/lib/constants";
import type {
  CheckedGroceryKeysDTO,
  DishDTO,
  GeneratePlanResponseDTO,
  GroceryDTO,
  PlanDTO,
  TemplateDTO,
} from "@/types/api";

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
  throw new Error("Missing Supabase env vars for Phase 7 integration tests.");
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
  const email = `phase7-${label}-${unique}@example.com`;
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

function jsonRequest(
  url: string,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  body?: unknown,
  origin = "http://localhost:3000",
): NextRequest {
  return new NextRequest(url, {
    method,
    headers: {
      origin,
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

async function createDishHelper(
  name: string,
  tagIds: string[],
  ingredients: Array<{ name: string; quantity: number | null; unit: "g" | "ml" | "pcs" | "pinch" }>,
): Promise<DishDTO> {
  const res = await postDishRoute(
    jsonRequest("http://localhost:3000/api/v1/dishes", "POST", {
      name,
      instructions: null,
      youtubeUrl: null,
      tagIds,
      ingredients,
    }),
  );
  expect(res.status).toBe(201);
  return ((await res.json()) as { data: DishDTO }).data;
}

describe("Phase 7: Gross Grocery Aggregation, Scaling, Check-offs & Isolation", () => {
  const admin = makeAdminClient();
  let userA: TestUser;
  let userB: TestUser;

  beforeAll(async () => {
    [userA, userB] = await Promise.all([
      createSignedInUser(admin, "usera"),
      createSignedInUser(admin, "userb"),
    ]);
  });

  afterAll(async () => {
    for (const u of [userA, userB]) {
      if (!u) continue;
      currentMockServerClient = u.client;
      await deleteMeRoute(
        jsonRequest("http://localhost:3000/api/v1/me", "DELETE", { confirmation: "DELETE" }),
      ).catch(async () => {
        await admin.auth.admin.deleteUser(u.id);
      });
    }
  });

  it("enforces 401 unauthenticated, 403 BAD_ORIGIN, and 404 cross-user/malformed plan isolation", async () => {
    currentMockServerClient = userA.client;

    await createDishHelper(
      "Starter Bowl",
      [SYSTEM_TAG_IDS.HEAVY_MEAL],
      [{ name: "Rice", quantity: 100, unit: "g" }],
    );

    const tmplRes = await postTemplateRoute(
      jsonRequest("http://localhost:3000/api/v1/templates", "POST", {
        name: "Solo Slot",
        tagIds: [SYSTEM_TAG_IDS.HEAVY_MEAL],
      }),
    );
    expect(tmplRes.status).toBe(201);
    const tmpl = ((await tmplRes.json()) as { data: TemplateDTO }).data;

    const genRes = await generatePlanRoute(
      jsonRequest("http://localhost:3000/api/v1/plans/generate", "POST", {
        timeframe: "day",
        startDate: "2026-12-01",
        templateId: tmpl.id,
        peopleCount: 1,
        name: "Isolation Plan",
      }),
    );
    expect(genRes.status).toBe(201);
    const planId = ((await genRes.json()) as { data: GeneratePlanResponseDTO }).data.plan.id;

    // 1. Unauthenticated -> 401
    currentMockServerClient = makeAnonClient();
    const unauthGet = await getPlanGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${planId}/grocery`, "GET"),
      { params: Promise.resolve({ id: planId }) },
    );
    expect(unauthGet.status).toBe(401);

    const unauthPut = await putCheckedGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${planId}/grocery/checked`, "PUT", {
        keys: ["rice|g"],
      }),
      { params: Promise.resolve({ id: planId }) },
    );
    expect(unauthPut.status).toBe(401);

    // 2. Bad Origin on mutation -> 403 BAD_ORIGIN
    currentMockServerClient = userA.client;
    const badOrigin = await putCheckedGroceryRoute(
      jsonRequest(
        `http://localhost:3000/api/v1/plans/${planId}/grocery/checked`,
        "PUT",
        { keys: ["rice|g"] },
        "https://evil.example",
      ),
      { params: Promise.resolve({ id: planId }) },
    );
    expect(badOrigin.status).toBe(403);
    const badOriginBody = (await badOrigin.json()) as { error: { code: string } };
    expect(badOriginBody.error.code).toBe("BAD_ORIGIN");

    // 3. Cross-user isolation -> 404 NOT_FOUND (NN-01)
    currentMockServerClient = userB.client;
    const crossGet = await getPlanGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${planId}/grocery`, "GET"),
      { params: Promise.resolve({ id: planId }) },
    );
    expect(crossGet.status).toBe(404);

    const crossPut = await putCheckedGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${planId}/grocery/checked`, "PUT", {
        keys: ["rice|g"],
      }),
      { params: Promise.resolve({ id: planId }) },
    );
    expect(crossPut.status).toBe(404);

    // 4. Malformed UUID -> 404 NOT_FOUND
    const badUuid = await getPlanGroceryRoute(
      jsonRequest("http://localhost:3000/api/v1/plans/not-a-uuid/grocery", "GET"),
      { params: Promise.resolve({ id: "not-a-uuid" }) },
    );
    expect(badUuid.status).toBe(404);

    currentMockServerClient = userA.client;
    const delPlan = await deletePlanRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${planId}`, "DELETE"),
      { params: Promise.resolve({ id: planId }) },
    );
    expect(delPlan.status).toBe(204);
  });

  it("aggregates same-name ingredients across units separately, honors pinch & ?people override, prunes stale checked keys, and handles empty slots", async () => {
    currentMockServerClient = userA.client;

    const dishHeavy = await createDishHelper(
      "Paneer Bowl",
      [SYSTEM_TAG_IDS.HEAVY_MEAL],
      [
        { name: "Tomato", quantity: 150, unit: "g" },
        { name: "Paneer", quantity: 100, unit: "g" },
        { name: "Salt", quantity: null, unit: "pinch" },
      ],
    );
    const dishLight = await createDishHelper(
      "Tomato Salad",
      [SYSTEM_TAG_IDS.LIGHT_MEAL],
      [
        { name: "  tomato ", quantity: 50, unit: "g" },
        { name: "tomato", quantity: 2, unit: "pcs" },
        { name: "Onion", quantity: 1.5, unit: "pcs" },
        { name: "salt", quantity: null, unit: "pinch" },
      ],
    );

    const tmplRes = await postTemplateRoute(
      jsonRequest("http://localhost:3000/api/v1/templates", "POST", {
        name: "Two Meal Day",
        tagIds: [SYSTEM_TAG_IDS.HEAVY_MEAL, SYSTEM_TAG_IDS.LIGHT_MEAL],
      }),
    );
    expect(tmplRes.status).toBe(201);
    const tmpl = ((await tmplRes.json()) as { data: TemplateDTO }).data;

    const genRes = await generatePlanRoute(
      jsonRequest("http://localhost:3000/api/v1/plans/generate", "POST", {
        timeframe: "day",
        startDate: "2026-12-02",
        templateId: tmpl.id,
        peopleCount: 2,
        name: "Grocery Accuracy Plan",
      }),
    );
    expect(genRes.status).toBe(201);
    const plan: PlanDTO = ((await genRes.json()) as { data: GeneratePlanResponseDTO }).data.plan;

    // Ensure slots explicitly point to our two target dishes in chronological order
    const slot0 = plan.days[0]!.slots[0]!;
    const slot1 = plan.days[0]!.slots[1]!;

    const swap0 = await patchSlotRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/slots/${slot0.id}`, "PATCH", {
        dishId: dishHeavy.id,
      }),
      { params: Promise.resolve({ id: plan.id, slotId: slot0.id }) },
    );
    expect(swap0.status).toBe(200);

    const swap1 = await patchSlotRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/slots/${slot1.id}`, "PATCH", {
        dishId: dishLight.id,
      }),
      { params: Promise.resolve({ id: plan.id, slotId: slot1.id }) },
    );
    expect(swap1.status).toBe(200);

    // 1. Default peopleCount = 2 aggregation
    const g2Res = await getPlanGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/grocery`, "GET"),
      { params: Promise.resolve({ id: plan.id }) },
    );
    expect(g2Res.status).toBe(200);
    const g2 = ((await g2Res.json()) as { data: GroceryDTO }).data;

    expect(g2.planId).toBe(plan.id);
    expect(g2.peopleCount).toBe(2);
    expect(g2.stats).toEqual({
      filledSlots: 2,
      emptySlots: 0,
      dishCount: 2,
      itemCount: 5,
    });

    // Alphabetical (nameNorm ASC), then UNIT_ORDER (g < ml < pcs < pinch)
    expect(g2.items.map((i) => i.key)).toEqual([
      "onion|pcs",
      "paneer|g",
      "salt|pinch",
      "tomato|g",
      "tomato|pcs",
    ]);

    expect(g2.items[0]).toMatchObject({
      name: "Onion",
      baseQuantity: 1.5,
      quantity: 3,
      unit: "pcs",
      checked: false,
    });
    expect(g2.items[1]).toMatchObject({
      name: "Paneer",
      baseQuantity: 100,
      quantity: 200,
      unit: "g",
    });
    // NN-06: single Salt (pinch) unscaled, null quantities
    expect(g2.items[2]).toMatchObject({
      name: "Salt",
      baseQuantity: null,
      quantity: null,
      unit: "pinch",
    });
    // NN-05 & NN-07: Tomato 150g + 50g = 200g base * 2 = 400g; first display casing "Tomato" wins
    expect(g2.items[3]).toMatchObject({
      name: "Tomato",
      baseQuantity: 200,
      quantity: 400,
      unit: "g",
    });
    // NN-05: tomato 2 pcs stays a distinct adjacent row (displayName title-cases "tomato" -> "Tomato")
    expect(g2.items[4]).toMatchObject({
      name: "Tomato",
      baseQuantity: 2,
      quantity: 4,
      unit: "pcs",
    });

    // 2. Transient ?people=5 override does NOT mutate stored peopleCount
    const g5Res = await getPlanGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/grocery?people=5`, "GET"),
      { params: Promise.resolve({ id: plan.id }) },
    );
    expect(g5Res.status).toBe(200);
    const g5 = ((await g5Res.json()) as { data: GroceryDTO }).data;
    expect(g5.peopleCount).toBe(5);
    expect(g5.items.find((i) => i.key === "onion|pcs")?.quantity).toBe(7.5);
    expect(g5.items.find((i) => i.key === "tomato|g")?.quantity).toBe(1000);
    expect(g5.items.find((i) => i.key === "salt|pinch")?.quantity).toBeNull();

    // Invalid ?people query bounds -> 400 VALIDATION_ERROR
    const badPeopleRes = await getPlanGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/grocery?people=21`, "GET"),
      { params: Promise.resolve({ id: plan.id }) },
    );
    expect(badPeopleRes.status).toBe(400);

    // 3. Persist checked keys with duplicate + stale keys -> server prunes to valid keys
    const putCheckedRes = await putCheckedGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/grocery/checked`, "PUT", {
        keys: ["onion|pcs", "stale-key|g", "salt|pinch", "onion|pcs"],
      }),
      { params: Promise.resolve({ id: plan.id }) },
    );
    expect(putCheckedRes.status).toBe(200);
    const checkedPayload = ((await putCheckedRes.json()) as { data: CheckedGroceryKeysDTO }).data;
    expect(checkedPayload.keys).toEqual(["onion|pcs", "salt|pinch"]);

    // Verify stored plan still has peopleCount = 2 and checked flags applied
    const gCheckRes = await getPlanGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/grocery`, "GET"),
      { params: Promise.resolve({ id: plan.id }) },
    );
    const gCheck = ((await gCheckRes.json()) as { data: GroceryDTO }).data;
    expect(gCheck.peopleCount).toBe(2);
    expect(gCheck.items.filter((i) => i.checked).map((i) => i.key)).toEqual([
      "onion|pcs",
      "salt|pinch",
    ]);

    // 4. Persisting peopleCount via PATCH /plans/[id] updates grocery baseline cleanly
    const patchPlanRes = await patchPlanRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}`, "PATCH", { peopleCount: 3 }),
      { params: Promise.resolve({ id: plan.id }) },
    );
    expect(patchPlanRes.status).toBe(200);

    // 5. Remove dishLight slot -> "onion|pcs" disappears from items & is pruned on next PUT
    const removeSlotRes = await deleteSlotRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/slots/${slot1.id}`, "DELETE"),
      { params: Promise.resolve({ id: plan.id, slotId: slot1.id }) },
    );
    expect(removeSlotRes.status).toBe(204);

    const gAfterRemoveRes = await getPlanGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/grocery`, "GET"),
      { params: Promise.resolve({ id: plan.id }) },
    );
    const gAfterRemove = ((await gAfterRemoveRes.json()) as { data: GroceryDTO }).data;
    expect(gAfterRemove.peopleCount).toBe(3);
    expect(gAfterRemove.items.map((i) => i.key)).toEqual(["paneer|g", "salt|pinch", "tomato|g"]);
    expect(gAfterRemove.items.filter((i) => i.checked).map((i) => i.key)).toEqual(["salt|pinch"]);

    const repruneRes = await putCheckedGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/grocery/checked`, "PUT", {
        keys: ["onion|pcs", "salt|pinch"],
      }),
      { params: Promise.resolve({ id: plan.id }) },
    );
    expect(((await repruneRes.json()) as { data: CheckedGroceryKeysDTO }).data.keys).toEqual([
      "salt|pinch",
    ]);

    // 6. Clear remaining slot -> empty plan stats (filledSlots = 0, itemCount = 0)
    const clearSlotRes = await patchSlotRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/slots/${slot0.id}`, "PATCH", {
        dishId: null,
      }),
      { params: Promise.resolve({ id: plan.id, slotId: slot0.id }) },
    );
    expect(clearSlotRes.status).toBe(200);

    const emptyGroceryRes = await getPlanGroceryRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${plan.id}/grocery`, "GET"),
      { params: Promise.resolve({ id: plan.id }) },
    );
    const emptyGrocery = ((await emptyGroceryRes.json()) as { data: GroceryDTO }).data;
    expect(emptyGrocery.items).toEqual([]);
    expect(emptyGrocery.stats).toEqual({
      filledSlots: 0,
      emptySlots: 1,
      dishCount: 0,
      itemCount: 0,
    });
  });
});
