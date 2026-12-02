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
import { DELETE as deleteDishByIdRoute } from "@/app/api/v1/dishes/[id]/route";
import { DELETE as deleteMeRoute } from "@/app/api/v1/me/route";
import { POST as addDaySlotRoute } from "@/app/api/v1/plans/[id]/days/[dayIndex]/slots/route";
import { POST as reshufflePlanRoute } from "@/app/api/v1/plans/[id]/reshuffle/route";
import {
  DELETE as deletePlanRoute,
  GET as getPlanRoute,
  PATCH as patchPlanRoute,
} from "@/app/api/v1/plans/[id]/route";
import { POST as rerollSlotRoute } from "@/app/api/v1/plans/[id]/slots/[slotId]/reroll/route";
import {
  DELETE as deleteSlotRoute,
  PATCH as patchSlotRoute,
} from "@/app/api/v1/plans/[id]/slots/[slotId]/route";
import { POST as generatePlanRoute } from "@/app/api/v1/plans/generate/route";
import { GET as getPlansRoute } from "@/app/api/v1/plans/route";
import { DELETE as deleteTagRoute, PATCH as patchTagRoute } from "@/app/api/v1/tags/[id]/route";
import { POST as postTagRoute } from "@/app/api/v1/tags/route";
import { GET as getTemplatesRoute, POST as postTemplateRoute } from "@/app/api/v1/templates/route";
import { DELETE as deleteTemplateByIdRoute } from "@/app/api/v1/templates/[id]/route";
import { LIMITS, SYSTEM_TAG_IDS } from "@/lib/constants";
import type {
  DishDTO,
  GeneratePlanResponseDTO,
  PlanDTO,
  PlanSummaryDTO,
  RerollSlotResponseDTO,
  SlotDTO,
  TagDTO,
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
  throw new Error("Missing Supabase env vars for Phase 6 integration tests.");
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
  const email = `phase6-${label}-${unique}@example.com`;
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
  method: "POST" | "PATCH" | "PUT" | "DELETE",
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

async function createDishHelper(name: string, tagIds: string[]): Promise<DishDTO> {
  const res = await postDishRoute(
    jsonRequest("http://localhost:3000/api/v1/dishes", "POST", {
      name,
      instructions: null,
      youtubeUrl: null,
      tagIds,
      ingredients: [{ name: "Salt", quantity: null, unit: "pinch" }],
    }),
  );
  expect(res.status).toBe(201);
  return ((await res.json()) as { data: DishDTO }).data;
}

describe("Phase 6: Plans Generation, Reshuffle, Slot Editing, Isolation & Limits", () => {
  const admin = makeAdminClient();
  let userA: TestUser;
  let userB: TestUser;
  let userCap: TestUser;

  beforeAll(async () => {
    userA = await createSignedInUser(admin, "a");
    userB = await createSignedInUser(admin, "b");
    userCap = await createSignedInUser(admin, "cap");
  });

  afterAll(async () => {
    for (const user of [userA, userB, userCap]) {
      if (user) {
        await admin.auth.admin.deleteUser(user.id);
      }
    }
  });

  it("enforces 401 unauthenticated, 403 BAD_ORIGIN, 422 NO_DISHES_AVAILABLE, and 404 invalid/foreign template", async () => {
    currentMockServerClient = makeAnonClient();
    expect(
      (await getPlansRoute(new NextRequest("http://localhost:3000/api/v1/plans"))).status,
    ).toBe(401);
    expect(
      (
        await generatePlanRoute(
          jsonRequest("http://localhost:3000/api/v1/plans/generate", "POST", {}),
        )
      ).status,
    ).toBe(401);

    currentMockServerClient = userA.client;
    const badOrigin = await generatePlanRoute(
      jsonRequest(
        "http://localhost:3000/api/v1/plans/generate",
        "POST",
        {
          timeframe: "week",
          startDate: "2026-12-01",
          templateId: "00000000-0000-4000-8000-000000000099",
          peopleCount: 2,
          name: null,
        },
        "https://evil.example",
      ),
    );
    expect(badOrigin.status).toBe(403);
    expect(((await badOrigin.json()) as { error: { code: string } }).error.code).toBe("BAD_ORIGIN");

    // Get User A's starter Standard day template
    const tplRes = await getTemplatesRoute(
      new NextRequest("http://localhost:3000/api/v1/templates"),
    );
    const starterTpl = ((await tplRes.json()) as { data: TemplateDTO[] }).data[0]!;

    // Generating with 0 dishes -> 422 NO_DISHES_AVAILABLE
    const emptyDictRes = await generatePlanRoute(
      jsonRequest("http://localhost:3000/api/v1/plans/generate", "POST", {
        timeframe: "week",
        startDate: "2026-12-01",
        templateId: starterTpl.id,
        peopleCount: 2,
        name: null,
      }),
    );
    expect(emptyDictRes.status).toBe(422);
    expect(((await emptyDictRes.json()) as { error: { code: string } }).error.code).toBe(
      "NO_DISHES_AVAILABLE",
    );

    // Invalid template UUID -> 404 NOT_FOUND
    const missingTplRes = await generatePlanRoute(
      jsonRequest("http://localhost:3000/api/v1/plans/generate", "POST", {
        timeframe: "day",
        startDate: "2026-12-01",
        templateId: "00000000-0000-4000-8000-000000000099",
        peopleCount: 1,
        name: null,
      }),
    );
    expect(missingTplRes.status).toBe(404);
  });

  it("generates Week & Month plans (< 1.5s), handles warnings, reshuffle all/empty, slot edits, position gaps, and NN-12 resilience", async () => {
    currentMockServerClient = userA.client;

    // Create custom tag "Protein" + dishes: 1 Light Meal, 2 Heavy Meal, 0 Light Snack
    const tagRes = await postTagRoute(
      jsonRequest("http://localhost:3000/api/v1/tags", "POST", {
        name: "Protein",
        color: "sky",
      }),
    );
    const customTag = ((await tagRes.json()) as { data: TagDTO }).data;

    const dishLight = await createDishHelper("Poha", [SYSTEM_TAG_IDS.LIGHT_MEAL]);
    const dishHeavy1 = await createDishHelper("Dal Rice", [
      SYSTEM_TAG_IDS.HEAVY_MEAL,
      customTag.id,
    ]);
    const dishHeavy2 = await createDishHelper("Palak Paneer", [SYSTEM_TAG_IDS.HEAVY_MEAL]);
    const dishJuice = await createDishHelper("Orange Juice", [SYSTEM_TAG_IDS.JUICE]);

    const tplRes = await getTemplatesRoute(
      new NextRequest("http://localhost:3000/api/v1/templates"),
    );
    const standardTpl = ((await tplRes.json()) as { data: TemplateDTO[] }).data[0]!;

    // 1. Generate Week plan (Standard day: Light Meal, Heavy Meal, Light Snack, Heavy Meal)
    const genWeekRes = await generatePlanRoute(
      jsonRequest("http://localhost:3000/api/v1/plans/generate", "POST", {
        timeframe: "week",
        startDate: "2026-12-01",
        templateId: standardTpl.id,
        peopleCount: 3,
        name: null,
      }),
    );
    expect(genWeekRes.status).toBe(201);
    const generated = ((await genWeekRes.json()) as { data: GeneratePlanResponseDTO }).data;

    expect(generated.plan.name).toBe("Week of 1 Dec");
    expect(generated.plan.startDate).toBe("2026-12-01");
    expect(generated.plan.endDate).toBe("2026-12-07");
    expect(generated.plan.numDays).toBe(7);
    expect(generated.plan.days).toHaveLength(7);
    expect(generated.plan.seed).toBeGreaterThanOrEqual(0);
    expect(generated.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "SINGLE_DISH_REPEATS",
          tagId: SYSTEM_TAG_IDS.LIGHT_MEAL,
          affectedSlots: 7,
        }),
        expect.objectContaining({
          code: "EMPTY_TAG_POOL",
          tagId: SYSTEM_TAG_IDS.LIGHT_SNACK,
          affectedSlots: 7,
        }),
      ]),
    );

    // Summary list shows filled=21, empty=7
    const listRes = await getPlansRoute(new NextRequest("http://localhost:3000/api/v1/plans"));
    const summaries = ((await listRes.json()) as { data: PlanSummaryDTO[] }).data;
    expect(summaries[0]).toMatchObject({
      id: generated.plan.id,
      filledSlots: 21,
      emptySlots: 7,
    });

    // 2. PATCH plan rename + startDate recomputation + peopleCount update
    const patchPlanRes = await patchPlanRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}`, "PATCH", {
        name: "December Week 1",
        startDate: "2026-12-05",
        peopleCount: 4,
      }),
      { params: Promise.resolve({ id: generated.plan.id }) },
    );
    expect(patchPlanRes.status).toBe(200);
    const updatedPlan = ((await patchPlanRes.json()) as { data: PlanDTO }).data;
    expect(updatedPlan.name).toBe("December Week 1");
    expect(updatedPlan.startDate).toBe("2026-12-05");
    expect(updatedPlan.endDate).toBe("2026-12-11");
    expect(updatedPlan.days[0]?.date).toBe("2026-12-05");
    expect(updatedPlan.peopleCount).toBe(4);

    // 3. Swap dish to ANY own dish regardless of tag (AC-EDIT-01)
    const day0SnackSlot = updatedPlan.days[0]!.slots[2]!;
    expect(day0SnackSlot.dish).toBeNull();
    const swapRes = await patchSlotRoute(
      jsonRequest(
        `http://localhost:3000/api/v1/plans/${generated.plan.id}/slots/${day0SnackSlot.id}`,
        "PATCH",
        { dishId: dishJuice.id },
      ),
      { params: Promise.resolve({ id: generated.plan.id, slotId: day0SnackSlot.id }) },
    );
    expect(swapRes.status).toBe(200);
    const swapped = ((await swapRes.json()) as { data: { slot: SlotDTO } }).data.slot;
    expect(swapped.dish?.id).toBe(dishJuice.id);

    // 4. Reroll slot rules (AC-EDIT-02): Heavy Meal (pool=2) returns OTHER dish; Light Meal (pool=1) -> ONLY_ONE_DISH
    const day0HeavySlot = updatedPlan.days[0]!.slots[1]!;
    const rerollHeavy = await rerollSlotRoute(
      jsonRequest(
        `http://localhost:3000/api/v1/plans/${generated.plan.id}/slots/${day0HeavySlot.id}/reroll`,
        "POST",
      ),
      { params: Promise.resolve({ id: generated.plan.id, slotId: day0HeavySlot.id }) },
    );
    expect(rerollHeavy.status).toBe(200);
    const rerollHeavyBody = ((await rerollHeavy.json()) as { data: RerollSlotResponseDTO }).data;
    expect(rerollHeavyBody.rerolled).toBe(true);
    expect(rerollHeavyBody.slot.dish?.id).not.toBe(day0HeavySlot.dish?.id);

    const day0LightSlot = updatedPlan.days[0]!.slots[0]!;
    const rerollLight = await rerollSlotRoute(
      jsonRequest(
        `http://localhost:3000/api/v1/plans/${generated.plan.id}/slots/${day0LightSlot.id}/reroll`,
        "POST",
      ),
      { params: Promise.resolve({ id: generated.plan.id, slotId: day0LightSlot.id }) },
    );
    expect(rerollLight.status).toBe(200);
    expect(((await rerollLight.json()) as { data: RerollSlotResponseDTO }).data).toMatchObject({
      rerolled: false,
      reason: "ONLY_ONE_DISH",
    });

    // 5. Add meal with customTag ("Protein") + delete position=1 slot -> preserves position gaps + 12/day cap
    const addProteinRes = await addDaySlotRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}/days/0/slots`, "POST", {
        tagId: customTag.id,
      }),
      { params: Promise.resolve({ id: generated.plan.id, dayIndex: "0" }) },
    );
    expect(addProteinRes.status).toBe(201);
    const addedSlot = ((await addProteinRes.json()) as { data: { slot: SlotDTO } }).data.slot;
    expect(addedSlot.position).toBe(4);
    expect(addedSlot.dish?.id).toBe(dishHeavy1.id);

    // Delete position=1 slot (day0HeavySlot) -> positions become [0, 2, 3, 4] cleanly without renumbering
    const delSlotRes = await deleteSlotRoute(
      jsonRequest(
        `http://localhost:3000/api/v1/plans/${generated.plan.id}/slots/${day0HeavySlot.id}`,
        "DELETE",
      ),
      { params: Promise.resolve({ id: generated.plan.id, slotId: day0HeavySlot.id }) },
    );
    expect(delSlotRes.status).toBe(204);

    const afterDelPlanRes = await getPlanRoute(
      new NextRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}`),
      { params: Promise.resolve({ id: generated.plan.id }) },
    );
    const afterDelPlan = ((await afterDelPlanRes.json()) as { data: PlanDTO }).data;
    expect(afterDelPlan.days[0]?.slots.map((s) => s.position)).toEqual([0, 2, 3, 4]);

    // Test 12/day cap on day 1 (starts with 4 slots -> add 8 -> 9th fails with 422 LIMIT_REACHED)
    for (let k = 0; k < 8; k += 1) {
      const addRes = await addDaySlotRoute(
        jsonRequest(
          `http://localhost:3000/api/v1/plans/${generated.plan.id}/days/1/slots`,
          "POST",
          {
            tagId: SYSTEM_TAG_IDS.JUICE,
          },
        ),
        { params: Promise.resolve({ id: generated.plan.id, dayIndex: "1" }) },
      );
      expect(addRes.status).toBe(201);
    }
    const overDayCapRes = await addDaySlotRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}/days/1/slots`, "POST", {
        tagId: SYSTEM_TAG_IDS.JUICE,
      }),
      { params: Promise.resolve({ id: generated.plan.id, dayIndex: "1" }) },
    );
    expect(overDayCapRes.status).toBe(422);
    expect(((await overDayCapRes.json()) as { error: { code: string } }).error.code).toBe(
      "LIMIT_REACHED",
    );

    // 6. Reshuffle empty vs all: add Snack dish first, then reshuffle "empty" preserves day0SnackSlot (Juice) and fills day 1..6 empty Snack slots
    const dishSnack = await createDishHelper("Roasted Makhana", [SYSTEM_TAG_IDS.LIGHT_SNACK]);
    const seedBeforeReshuffle = afterDelPlan.seed;
    const reshuffleEmptyRes = await reshufflePlanRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}/reshuffle`, "POST", {
        scope: "empty",
      }),
      { params: Promise.resolve({ id: generated.plan.id }) },
    );
    expect(reshuffleEmptyRes.status).toBe(200);
    const afterEmptyReshuffle = (
      (await reshuffleEmptyRes.json()) as { data: GeneratePlanResponseDTO }
    ).data.plan;
    expect(afterEmptyReshuffle.seed).toBe(seedBeforeReshuffle);
    expect(afterEmptyReshuffle.days[0]?.slots[1]?.dish?.id).toBe(dishJuice.id);
    expect(afterEmptyReshuffle.days[1]?.slots[2]?.dish?.id).toBe(dishSnack.id);

    const reshuffleAllRes = await reshufflePlanRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}/reshuffle`, "POST", {
        scope: "all",
      }),
      { params: Promise.resolve({ id: generated.plan.id }) },
    );
    expect(reshuffleAllRes.status).toBe(200);
    const afterAllReshuffle = ((await reshuffleAllRes.json()) as { data: GeneratePlanResponseDTO })
      .data.plan;
    // Day 0 still has 4 slots (deleted slot was NOT restored)
    expect(afterAllReshuffle.days[0]?.slots).toHaveLength(4);
    expect(afterAllReshuffle.days[0]?.slots[1]?.dish?.id).toBe(dishSnack.id);

    // 7. Live tag rename + NN-12 dish delete + custom tag delete resilience
    await patchTagRoute(
      jsonRequest(`http://localhost:3000/api/v1/tags/${customTag.id}`, "PATCH", {
        name: "High Protein",
      }),
      { params: Promise.resolve({ id: customTag.id }) },
    );

    const afterTagRenameRes = await getPlanRoute(
      new NextRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}`),
      { params: Promise.resolve({ id: generated.plan.id }) },
    );
    const renamedSlot = (
      (await afterTagRenameRes.json()) as { data: PlanDTO }
    ).data.days[0]!.slots.find((s) => s.id === addedSlot.id)!;
    expect(renamedSlot.tagName).toBe("High Protein");
    expect(renamedSlot.tag?.name).toBe("High Protein");

    // Delete dishHeavy1 (used by addedSlot) -> slot persists with dish = null
    await deleteDishByIdRoute(
      jsonRequest(`http://localhost:3000/api/v1/dishes/${dishHeavy1.id}`, "DELETE"),
      { params: Promise.resolve({ id: dishHeavy1.id }) },
    );
    // Delete customTag (not used in templates!) -> addedSlot keeps tagName snapshot ("High Protein") & tag=null
    const delTagRes = await deleteTagRoute(
      jsonRequest(`http://localhost:3000/api/v1/tags/${customTag.id}`, "DELETE"),
      { params: Promise.resolve({ id: customTag.id }) },
    );
    expect(delTagRes.status).toBe(204);

    const afterResilienceRes = await getPlanRoute(
      new NextRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}`),
      { params: Promise.resolve({ id: generated.plan.id }) },
    );
    const degradedSlot = (
      (await afterResilienceRes.json()) as { data: PlanDTO }
    ).data.days[0]!.slots.find((s) => s.id === addedSlot.id)!;
    expect(degradedSlot.tag).toBeNull();
    // Creation-time snapshot is preserved once tag_id becomes NULL (docs/02 §3.9, docs/03 §6.2).
    expect(degradedSlot.tagName).toBe("Protein");
    expect(degradedSlot.dish).toBeNull();

    // Rerolling deleted-tag slot draws from "any dish"
    const rerollOrphan = await rerollSlotRoute(
      jsonRequest(
        `http://localhost:3000/api/v1/plans/${generated.plan.id}/slots/${addedSlot.id}/reroll`,
        "POST",
      ),
      { params: Promise.resolve({ id: generated.plan.id, slotId: addedSlot.id }) },
    );
    expect(rerollOrphan.status).toBe(200);
    expect(((await rerollOrphan.json()) as { data: RerollSlotResponseDTO }).data.rerolled).toBe(
      true,
    );

    // 8. Cross-user isolation (NN-01 -> 404 everywhere for User B)
    currentMockServerClient = userB.client;
    expect(
      (await getPlansRoute(new NextRequest("http://localhost:3000/api/v1/plans"))).status,
    ).toBe(200);
    const userBGet = await getPlanRoute(
      new NextRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}`),
      { params: Promise.resolve({ id: generated.plan.id }) },
    );
    expect(userBGet.status).toBe(404);
    const userBPatch = await patchPlanRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}`, "PATCH", {
        name: "Hacked",
      }),
      { params: Promise.resolve({ id: generated.plan.id }) },
    );
    expect(userBPatch.status).toBe(404);
    const userBReshuffle = await reshufflePlanRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}/reshuffle`, "POST", {
        scope: "all",
      }),
      { params: Promise.resolve({ id: generated.plan.id }) },
    );
    expect(userBReshuffle.status).toBe(404);
    const userBAddSlot = await addDaySlotRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}/days/0/slots`, "POST", {
        tagId: SYSTEM_TAG_IDS.JUICE,
      }),
      { params: Promise.resolve({ id: generated.plan.id, dayIndex: "0" }) },
    );
    expect(userBAddSlot.status).toBe(404);

    // 9. Month (30 days x 12 slots = 360 slots) generation latency < 1.5s (AC-PERF-02)
    currentMockServerClient = userA.client;
    const bigTplRes = await postTemplateRoute(
      jsonRequest("http://localhost:3000/api/v1/templates", "POST", {
        name: "Full 12-Slot Day",
        isDefault: false,
        tagIds: Array.from({ length: 12 }, () => SYSTEM_TAG_IDS.HEAVY_MEAL),
      }),
    );
    expect(bigTplRes.status).toBe(201);
    const bigTpl = ((await bigTplRes.json()) as { data: TemplateDTO }).data;

    const t0 = performance.now();
    const monthGenRes = await generatePlanRoute(
      jsonRequest("http://localhost:3000/api/v1/plans/generate", "POST", {
        timeframe: "month",
        startDate: "2026-12-01",
        templateId: bigTpl.id,
        peopleCount: 2,
        name: null,
      }),
    );
    const elapsedMs = performance.now() - t0;
    expect(monthGenRes.status).toBe(201);
    const monthPlan = ((await monthGenRes.json()) as { data: GeneratePlanResponseDTO }).data.plan;
    expect(monthPlan.days).toHaveLength(30);
    expect(monthPlan.days[0]?.slots).toHaveLength(12);
    expect(elapsedMs).toBeLessThan(1500);

    // Cleanup templates & plans cleanly
    await deletePlanRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${monthPlan.id}`, "DELETE"),
      { params: Promise.resolve({ id: monthPlan.id }) },
    );
    await deletePlanRoute(
      jsonRequest(`http://localhost:3000/api/v1/plans/${generated.plan.id}`, "DELETE"),
      { params: Promise.resolve({ id: generated.plan.id }) },
    );
    await deleteTemplateByIdRoute(
      jsonRequest(`http://localhost:3000/api/v1/templates/${bigTpl.id}`, "DELETE"),
      { params: Promise.resolve({ id: bigTpl.id }) },
    );
    for (const d of [dishLight, dishHeavy2, dishJuice, dishSnack]) {
      await deleteDishByIdRoute(
        jsonRequest(`http://localhost:3000/api/v1/dishes/${d.id}`, "DELETE"),
        { params: Promise.resolve({ id: d.id }) },
      );
    }
  });

  it("enforces the 100-plan limit per user (LIMIT_REACHED)", async () => {
    currentMockServerClient = userCap.client;
    await createDishHelper("Quick Dal", [SYSTEM_TAG_IDS.HEAVY_MEAL]);
    const tplRes = await getTemplatesRoute(
      new NextRequest("http://localhost:3000/api/v1/templates"),
    );
    const starterTpl = ((await tplRes.json()) as { data: TemplateDTO[] }).data[0]!;

    // Seed 100 lightweight meal_plans rows directly for userCap
    const rows = Array.from({ length: LIMITS.PLANS_PER_USER_MAX }, (_, idx) => ({
      user_id: userCap.id,
      name: `Seed Plan ${idx + 1}`,
      timeframe: "day" as const,
      num_days: 1,
      start_date: "2026-12-01",
      people_count: 1,
      seed: idx + 1,
    }));
    const { error: seedErr } = await admin.from("meal_plans").insert(rows);
    expect(seedErr).toBeNull();

    const overLimitRes = await generatePlanRoute(
      jsonRequest("http://localhost:3000/api/v1/plans/generate", "POST", {
        timeframe: "day",
        startDate: "2026-12-02",
        templateId: starterTpl.id,
        peopleCount: 1,
        name: null,
      }),
    );
    expect(overLimitRes.status).toBe(422);
    expect(((await overLimitRes.json()) as { error: { code: string } }).error.code).toBe(
      "LIMIT_REACHED",
    );
  });

  it("deletes account via DELETE /api/v1/me cleanly when user has active meal plans linked to dishes", async () => {
    const tempUser = await createSignedInUser(admin, "delplan");
    currentMockServerClient = tempUser.client;

    await createDishHelper("Delete Test Curry", [SYSTEM_TAG_IDS.HEAVY_MEAL]);
    const tplRes = await getTemplatesRoute(
      new NextRequest("http://localhost:3000/api/v1/templates"),
    );
    const starterTpl = ((await tplRes.json()) as { data: TemplateDTO[] }).data[0]!;

    const genRes = await generatePlanRoute(
      jsonRequest("http://localhost:3000/api/v1/plans/generate", "POST", {
        timeframe: "day",
        startDate: "2026-12-02",
        templateId: starterTpl.id,
        peopleCount: 1,
        name: null,
      }),
    );
    expect(genRes.status).toBe(201);

    const delMeRes = await deleteMeRoute(
      jsonRequest("http://localhost:3000/api/v1/me", "DELETE", { confirm: "DELETE" }),
    );
    expect(delMeRes.status).toBe(204);
  });
});
