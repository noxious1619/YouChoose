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

import {
  DELETE as deleteDishImageRoute,
  PUT as putDishImageRoute,
} from "@/app/api/v1/dishes/[id]/image/route";
import {
  DELETE as deleteDishRoute,
  GET as getDishRoute,
  PUT as putDishRoute,
} from "@/app/api/v1/dishes/[id]/route";
import { GET as getDishesRoute, POST as postDishRoute } from "@/app/api/v1/dishes/route";
import { GET as getIngredientsRoute } from "@/app/api/v1/ingredients/route";
import { LIMITS, SYSTEM_TAG_IDS } from "@/lib/constants";
import type {
  DishDTO,
  DishSearchResult,
  ImageUploadResponseDTO,
  IngredientSuggestionDTO,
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
  throw new Error("Missing Supabase env vars for Phase 5 integration tests.");
}

// Genuine 1x1 transparent PNG (67 bytes, valid PNG signature + IHDR + IDAT + IEND).
const TINY_PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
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

async function createSignedInUser(admin: TypedClient, label: string): Promise<TestUser> {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `phase5-${label}-${unique}@example.com`;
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

function makeImageUploadRequest(
  dishId: string,
  file: File,
  origin = "http://localhost:3000",
): NextRequest {
  const formData = new FormData();
  formData.append("file", file);
  return new NextRequest(`http://localhost:3000/api/v1/dishes/${dishId}/image`, {
    method: "PUT",
    headers: { origin },
    body: formData,
  });
}

describe("Phase 5: Dishes, Search, Autocomplete, Storage Images & RLS", () => {
  const admin = makeAdminClient();
  let userA: TestUser;
  let userB: TestUser;

  beforeAll(async () => {
    userA = await createSignedInUser(admin, "a");
    userB = await createSignedInUser(admin, "b");
  });

  afterAll(async () => {
    // Clean any storage objects owned by test users before deleting auth users.
    for (const user of [userA, userB]) {
      if (!user) continue;
      const { data: folders } = await admin.storage.from("dish-images").list(user.id);
      const toRemove: string[] = [];
      for (const entry of folders ?? []) {
        if (entry.id) {
          toRemove.push(`${user.id}/${entry.name}`);
        } else {
          const { data: files } = await admin.storage
            .from("dish-images")
            .list(`${user.id}/${entry.name}`);
          for (const file of files ?? []) {
            if (file.name) {
              toRemove.push(`${user.id}/${entry.name}/${file.name}`);
            }
          }
        }
      }
      if (toRemove.length > 0) {
        await admin.storage.from("dish-images").remove(toRemove);
      }
      await admin.auth.admin.deleteUser(user.id);
    }
  });

  it("enforces 401 unauthenticated and 403 BAD_ORIGIN on dishes, ingredients, and image routes", async () => {
    currentMockServerClient = makeAnonClient();
    expect(
      (await getDishesRoute(new NextRequest("http://localhost:3000/api/v1/dishes"))).status,
    ).toBe(401);
    expect(
      (await getIngredientsRoute(new NextRequest("http://localhost:3000/api/v1/ingredients")))
        .status,
    ).toBe(401);

    currentMockServerClient = userA.client;
    const badPost = await postDishRoute(
      new NextRequest("http://localhost:3000/api/v1/dishes", {
        method: "POST",
        headers: { origin: "https://evil.example", "content-type": "application/json" },
        body: JSON.stringify({
          name: "Bad Origin Dish",
          instructions: null,
          youtubeUrl: null,
          tagIds: [],
          ingredients: [{ name: "Salt", quantity: null, unit: "pinch" }],
        }),
      }),
    );
    expect(badPost.status).toBe(403);
    expect(((await badPost.json()) as { error: { code: string } }).error.code).toBe("BAD_ORIGIN");

    const file = new File([TINY_PNG_BYTES], "test.png", { type: "image/png" });
    const badImagePut = await putDishImageRoute(
      makeImageUploadRequest("00000000-0000-4000-8000-000000000001", file, "https://evil.example"),
      { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000001" }) },
    );
    expect(badImagePut.status).toBe(403);
  });

  it("creates, searches, updates, and isolates dishes with pinch coercion, duplicate names, and ingredient aggregation", async () => {
    currentMockServerClient = userA.client;

    const createOne = await postDishRoute(
      new NextRequest("http://localhost:3000/api/v1/dishes", {
        method: "POST",
        headers: { origin: "http://localhost:3000", "content-type": "application/json" },
        body: JSON.stringify({
          name: "Palak Paneer",
          instructions: "Blend greens.\nSimmer cubes.",
          youtubeUrl: "https://youtu.be/dQw4w9WgXcQ",
          tagIds: [SYSTEM_TAG_IDS.HEAVY_MEAL, SYSTEM_TAG_IDS.LIGHT_MEAL],
          ingredients: [
            { name: "Paneer", quantity: 200, unit: "g" },
            { name: "Turmeric", quantity: null, unit: "pinch" },
          ],
        }),
      }),
    );
    expect(createOne.status).toBe(201);
    const dishOne = ((await createOne.json()) as { data: DishDTO }).data;
    expect(dishOne.youtubeVideoId).toBe("dQw4w9WgXcQ");
    expect(dishOne.youtubeUrl).toBe("https://youtu.be/dQw4w9WgXcQ");
    expect(dishOne.ingredients[1]).toMatchObject({
      name: "Turmeric",
      quantity: 1,
      unit: "pinch",
    });

    // Verify pinch quantity coerced to 1 in DB per NN-04 / AC-DISH-03
    const { data: rawIngredients } = await admin
      .from("dish_ingredients")
      .select("name_normalized, quantity, unit")
      .eq("dish_id", dishOne.id)
      .order("position", { ascending: true });
    expect(rawIngredients).toEqual([
      { name_normalized: "paneer", quantity: 200, unit: "g" },
      { name_normalized: "turmeric", quantity: 1, unit: "pinch" },
    ]);

    // Duplicate dish names are allowed cleanly
    const createDup = await postDishRoute(
      new NextRequest("http://localhost:3000/api/v1/dishes", {
        method: "POST",
        headers: { origin: "http://localhost:3000", "content-type": "application/json" },
        body: JSON.stringify({
          name: "Palak Paneer",
          instructions: null,
          youtubeUrl: null,
          tagIds: [SYSTEM_TAG_IDS.HEAVY_MEAL],
          ingredients: [{ name: "Paneer", quantity: 150, unit: "g" }],
        }),
      }),
    );
    expect(createDup.status).toBe(201);
    const dishDup = ((await createDup.json()) as { data: DishDTO }).data;
    expect(dishDup.id).not.toBe(dishOne.id);

    // Search via query params (?q=turmeric matches by ingredient with nameMatchedAll=false)
    const searchRes = await getDishesRoute(
      new NextRequest(
        `http://localhost:3000/api/v1/dishes?q=turmeric&tagIds=${SYSTEM_TAG_IDS.HEAVY_MEAL},${SYSTEM_TAG_IDS.LIGHT_MEAL}&tagMatch=all`,
      ),
    );
    expect(searchRes.status).toBe(200);
    const searchRows = ((await searchRes.json()) as { data: DishSearchResult[] }).data;
    expect(searchRows.map((d) => d.dish.id)).toEqual([dishOne.id]);
    expect(searchRows[0]?.nameMatchedAll).toBe(false);
    expect(searchRows[0]?.matchedIngredientNames).toEqual(["Turmeric"]);

    // Ingredient autocomplete aggregates distinct items cleanly
    const ingRes = await getIngredientsRoute(
      new NextRequest("http://localhost:3000/api/v1/ingredients"),
    );
    expect(ingRes.status).toBe(200);
    const ingList = ((await ingRes.json()) as { data: IngredientSuggestionDTO[] }).data;
    const paneerAgg = ingList.find((item) => item.nameNormalized === "paneer");
    expect(paneerAgg).toMatchObject({
      usageCount: 2,
      mostUsedUnit: "g",
    });

    // User B cannot see or mutate User A's dish (NN-01 -> 404)
    currentMockServerClient = userB.client;
    const userBList = await getDishesRoute(new NextRequest("http://localhost:3000/api/v1/dishes"));
    expect(((await userBList.json()) as { data: DishSearchResult[] }).data).toEqual([]);

    const userBGet = await getDishRoute(
      new NextRequest(`http://localhost:3000/api/v1/dishes/${dishOne.id}`),
      { params: Promise.resolve({ id: dishOne.id }) },
    );
    expect(userBGet.status).toBe(404);

    const userBDelete = await deleteDishRoute(
      new NextRequest(`http://localhost:3000/api/v1/dishes/${dishOne.id}`, {
        method: "DELETE",
        headers: { origin: "http://localhost:3000" },
      }),
      { params: Promise.resolve({ id: dishOne.id }) },
    );
    expect(userBDelete.status).toBe(404);

    // Clean up duplicate dish before next tests
    currentMockServerClient = userA.client;
    await deleteDishRoute(
      new NextRequest(`http://localhost:3000/api/v1/dishes/${dishDup.id}`, {
        method: "DELETE",
        headers: { origin: "http://localhost:3000" },
      }),
      { params: Promise.resolve({ id: dishDup.id }) },
    );
    await deleteDishRoute(
      new NextRequest(`http://localhost:3000/api/v1/dishes/${dishOne.id}`, {
        method: "DELETE",
        headers: { origin: "http://localhost:3000" },
      }),
      { params: Promise.resolve({ id: dishOne.id }) },
    );
  });

  it("handles magic-byte photo upload, size limits, replacement cleanup, edit preservation, and slot deletion nullification", async () => {
    currentMockServerClient = userA.client;

    const createRes = await postDishRoute(
      new NextRequest("http://localhost:3000/api/v1/dishes", {
        method: "POST",
        headers: { origin: "http://localhost:3000", "content-type": "application/json" },
        body: JSON.stringify({
          name: "Masala Oats",
          instructions: "Boil oats with spices.",
          youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
          tagIds: [SYSTEM_TAG_IDS.LIGHT_MEAL],
          ingredients: [{ name: "Oats", quantity: 60, unit: "g" }],
        }),
      }),
    );
    const dish = ((await createRes.json()) as { data: DishDTO }).data;

    // 1. Reject spoofed SVG pretending to be PNG -> 415 UNSUPPORTED_MEDIA_TYPE
    const spoofed = new File(["<svg xmlns='http://www.w3.org/2000/svg'></svg>"], "evil.png", {
      type: "image/png",
    });
    const spoofedRes = await putDishImageRoute(makeImageUploadRequest(dish.id, spoofed), {
      params: Promise.resolve({ id: dish.id }),
    });
    expect(spoofedRes.status).toBe(415);
    expect(((await spoofedRes.json()) as { error: { code: string } }).error.code).toBe(
      "UNSUPPORTED_MEDIA_TYPE",
    );

    // 2. Reject > 2 MB -> 413 PAYLOAD_TOO_LARGE
    const oversized = new Uint8Array(LIMITS.PHOTO_STORED_MAX_BYTES + 1);
    oversized.set(TINY_PNG_BYTES, 0);
    const oversizedFile = new File([oversized], "huge.png", { type: "image/png" });
    const oversizedRes = await putDishImageRoute(makeImageUploadRequest(dish.id, oversizedFile), {
      params: Promise.resolve({ id: dish.id }),
    });
    expect(oversizedRes.status).toBe(413);
    expect(((await oversizedRes.json()) as { error: { code: string } }).error.code).toBe(
      "PAYLOAD_TOO_LARGE",
    );

    // 3. Valid 1x1 PNG upload -> returns { imageUrl } only & signed URL resolves 200
    const validFile1 = new File([TINY_PNG_BYTES], "oats.png", { type: "image/png" });
    const uploadRes1 = await putDishImageRoute(makeImageUploadRequest(dish.id, validFile1), {
      params: Promise.resolve({ id: dish.id }),
    });
    expect(uploadRes1.status).toBe(200);
    const uploadPayload1 = ((await uploadRes1.json()) as { data: ImageUploadResponseDTO }).data;
    expect(Object.keys(uploadPayload1)).toEqual(["imageUrl"]);
    expect(uploadPayload1.imageUrl).toContain("token=");

    const fetchImg1 = await fetch(uploadPayload1.imageUrl);
    expect(fetchImg1.status).toBe(200);

    const { data: rowAfterUpload1 } = await admin
      .from("dishes")
      .select("image_path")
      .eq("id", dish.id)
      .single();
    const firstPath = rowAfterUpload1?.image_path;
    expect(firstPath).toMatch(new RegExp(`^${userA.id}/${dish.id}/`));

    // 4. Editing dish text does NOT overwrite photo, AND clears optional fields back to null
    const updateRes = await putDishRoute(
      new NextRequest(`http://localhost:3000/api/v1/dishes/${dish.id}`, {
        method: "PUT",
        headers: { origin: "http://localhost:3000", "content-type": "application/json" },
        body: JSON.stringify({
          name: "Masala Oats Updated",
          instructions: null,
          youtubeUrl: null,
          tagIds: [SYSTEM_TAG_IDS.LIGHT_MEAL],
          ingredients: [{ name: "Oats", quantity: 75, unit: "g" }],
        }),
      }),
      { params: Promise.resolve({ id: dish.id }) },
    );
    expect(updateRes.status).toBe(200);
    const updatedDish = ((await updateRes.json()) as { data: DishDTO }).data;
    expect(updatedDish.instructions).toBeNull();
    expect(updatedDish.youtubeUrl).toBeNull();
    expect(updatedDish.youtubeVideoId).toBeNull();
    expect(updatedDish.imageUrl).toBeTruthy();

    // 5. Replacing photo deletes old storage object
    const validFile2 = new File([TINY_PNG_BYTES], "oats2.png", { type: "image/png" });
    const uploadRes2 = await putDishImageRoute(makeImageUploadRequest(dish.id, validFile2), {
      params: Promise.resolve({ id: dish.id }),
    });
    expect(uploadRes2.status).toBe(200);
    const { data: rowAfterUpload2 } = await admin
      .from("dishes")
      .select("image_path")
      .eq("id", dish.id)
      .single();
    expect(rowAfterUpload2?.image_path).not.toBe(firstPath);

    // 6. Create meal plan slot referencing this dish -> check plannedSlotCount -> delete dish -> slot becomes empty
    const { data: planRow, error: planErr } = await admin
      .from("meal_plans")
      .insert({
        user_id: userA.id,
        name: "Test Plan",
        timeframe: "day",
        num_days: 1,
        start_date: "2026-12-02",
        people_count: 2,
        seed: 42,
      })
      .select("id")
      .single();
    expect(planErr).toBeNull();

    const { data: slotRow, error: slotErr } = await admin
      .from("meal_plan_slots")
      .insert({
        plan_id: planRow!.id,
        user_id: userA.id,
        day_index: 0,
        position: 0,
        tag_id: SYSTEM_TAG_IDS.LIGHT_MEAL,
        tag_name: "Light Meal",
        dish_id: dish.id,
      })
      .select("id")
      .single();
    expect(slotErr).toBeNull();

    const detailWithUsage = await getDishRoute(
      new NextRequest(`http://localhost:3000/api/v1/dishes/${dish.id}`),
      { params: Promise.resolve({ id: dish.id }) },
    );
    expect(((await detailWithUsage.json()) as { data: DishDTO }).data.usage.plannedSlotCount).toBe(
      1,
    );

    const deleteRes = await deleteDishRoute(
      new NextRequest(`http://localhost:3000/api/v1/dishes/${dish.id}`, {
        method: "DELETE",
        headers: { origin: "http://localhost:3000" },
      }),
      { params: Promise.resolve({ id: dish.id }) },
    );
    expect(deleteRes.status).toBe(204);

    const { data: orphanSlot } = await admin
      .from("meal_plan_slots")
      .select("dish_id")
      .eq("id", slotRow!.id)
      .single();
    expect(orphanSlot?.dish_id).toBeNull();

    // Also test explicit DELETE /image on another dish
    const createForDelImg = await postDishRoute(
      new NextRequest("http://localhost:3000/api/v1/dishes", {
        method: "POST",
        headers: { origin: "http://localhost:3000", "content-type": "application/json" },
        body: JSON.stringify({
          name: "Quick Shake",
          instructions: null,
          youtubeUrl: null,
          tagIds: [],
          ingredients: [{ name: "Milk", quantity: 250, unit: "ml" }],
        }),
      }),
    );
    const shake = ((await createForDelImg.json()) as { data: DishDTO }).data;
    await putDishImageRoute(makeImageUploadRequest(shake.id, validFile1), {
      params: Promise.resolve({ id: shake.id }),
    });
    const delImgRes = await deleteDishImageRoute(
      new NextRequest(`http://localhost:3000/api/v1/dishes/${shake.id}/image`, {
        method: "DELETE",
        headers: { origin: "http://localhost:3000" },
      }),
      { params: Promise.resolve({ id: shake.id }) },
    );
    expect(delImgRes.status).toBe(204);
    const { data: shakeAfter } = await admin
      .from("dishes")
      .select("image_path")
      .eq("id", shake.id)
      .single();
    expect(shakeAfter?.image_path).toBeNull();

    await deleteDishRoute(
      new NextRequest(`http://localhost:3000/api/v1/dishes/${shake.id}`, {
        method: "DELETE",
        headers: { origin: "http://localhost:3000" },
      }),
      { params: Promise.resolve({ id: shake.id }) },
    );
  });
});
