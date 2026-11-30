import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SYSTEM_TAG_IDS } from "@/lib/constants";
import type { Database } from "@/types/database";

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

interface TestUserContext {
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

async function createSignedInTestUser(
  admin: TypedClient,
  label: string,
  fullName?: string,
): Promise<TestUserContext> {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `phase1-${label}-${unique}@example.com`;
  const password = "TestPassword123!";

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: fullName ? { full_name: fullName } : undefined,
  });
  if (createError || !created.user) {
    throw new Error(`Failed creating test user ${label}: ${createError?.message ?? "unknown"}`);
  }

  const authProbe = makeAnonClient();
  const { data: signedIn, error: signInError } = await authProbe.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError || !signedIn.session) {
    throw new Error(`Failed signing in test user ${label}: ${signInError?.message ?? "unknown"}`);
  }

  const client = createClient<Database>(SUPABASE_URL!, PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${signedIn.session.access_token}`,
      },
    },
  });

  return { id: created.user.id, email, client };
}

describe("Phase 1: Database schema, constraints, triggers, RLS, RPCs, and storage", () => {
  const admin = makeAdminClient();
  const anon = makeAnonClient();
  const createdUserIds: string[] = [];
  const uploadedPaths: string[] = [];

  let userA: TestUserContext;
  let userB: TestUserContext;

  const longFullName = "A".repeat(55); // Tests left(..., 40) truncation on signup profile creation.

  beforeAll(async () => {
    userA = await createSignedInTestUser(admin, "a", longFullName);
    createdUserIds.push(userA.id);

    userB = await createSignedInTestUser(admin, "b", "User B");
    createdUserIds.push(userB.id);
  });

  afterAll(async () => {
    if (uploadedPaths.length > 0) {
      await admin.storage.from("dish-images").remove(uploadedPaths);
    }
    for (const userId of createdUserIds) {
      await admin.auth.admin.deleteUser(userId);
    }
  });

  it("allows anon read of only the 6 fixed-UUID system tags and denies user tables", async () => {
    const { data: sysTags, error: sysErr } = await anon
      .from("tags")
      .select("id, name, color, system_rank, user_id")
      .order("system_rank", { ascending: true });

    expect(sysErr).toBeNull();
    expect(sysTags).toHaveLength(6);
    expect(sysTags?.map((t) => t.id)).toEqual([
      SYSTEM_TAG_IDS.HEAVY_MEAL,
      SYSTEM_TAG_IDS.LIGHT_MEAL,
      SYSTEM_TAG_IDS.HEAVY_SNACK,
      SYSTEM_TAG_IDS.LIGHT_SNACK,
      SYSTEM_TAG_IDS.SHAKE,
      SYSTEM_TAG_IDS.JUICE,
    ]);
    expect(sysTags?.every((t) => t.user_id === null)).toBe(true);

    const { data: anonProfiles } = await anon.from("profiles").select("*");
    const { data: anonDishes } = await anon.from("dishes").select("*");
    const { data: anonPlans } = await anon.from("meal_plans").select("*");
    expect(anonProfiles).toEqual([]);
    expect(anonDishes).toEqual([]);
    expect(anonPlans).toEqual([]);
  });

  it("seeds truncated profile and default Standard day template on auth signup", async () => {
    const { data: profile, error: profErr } = await userA.client
      .from("profiles")
      .select("id, display_name")
      .single();

    expect(profErr).toBeNull();
    expect(profile?.id).toBe(userA.id);
    expect(profile?.display_name).toBe("A".repeat(40));

    const { data: templates, error: tplErr } = await userA.client
      .from("meal_templates")
      .select("id, name, is_default, meal_template_slots(position, tag_id)")
      .order("position", { referencedTable: "meal_template_slots", ascending: true });

    expect(tplErr).toBeNull();
    expect(templates).toHaveLength(1);
    expect(templates?.[0]?.name).toBe("Standard day");
    expect(templates?.[0]?.is_default).toBe(true);
    expect(templates?.[0]?.meal_template_slots).toEqual([
      { position: 0, tag_id: SYSTEM_TAG_IDS.LIGHT_MEAL },
      { position: 1, tag_id: SYSTEM_TAG_IDS.HEAVY_MEAL },
      { position: 2, tag_id: SYSTEM_TAG_IDS.LIGHT_SNACK },
      { position: 3, tag_id: SYSTEM_TAG_IDS.HEAVY_MEAL },
    ]);
  });

  it("locks system tags from user mutation and blocks system tag name collisions", async () => {
    const { data: updatedSys } = await userA.client
      .from("tags")
      .update({ name: "Hacked" })
      .eq("id", SYSTEM_TAG_IDS.HEAVY_MEAL)
      .select("id");
    expect(updatedSys).toEqual([]);

    const { data: deletedSys } = await userA.client
      .from("tags")
      .delete()
      .eq("id", SYSTEM_TAG_IDS.HEAVY_MEAL)
      .select("id");
    expect(deletedSys).toEqual([]);

    // Custom tag colliding with system tag ("Heavy Meal") must fail via trigger.
    const { error: collisionErr } = await userA.client.from("tags").insert({
      user_id: userA.id,
      name: "Heavy Meal",
      name_normalized: "heavy meal",
      color: "teal",
    });
    expect(collisionErr).not.toBeNull();
    expect(collisionErr?.message).toContain("TAG_NAME_TAKEN");

    // Duplicate custom tag for same user fails, while User B can reuse the same custom name.
    const { error: custom1Err } = await userA.client.from("tags").insert({
      user_id: userA.id,
      name: "Breakfast",
      name_normalized: "breakfast",
      color: "teal",
    });
    expect(custom1Err).toBeNull();

    const { error: dupCustomErr } = await userA.client.from("tags").insert({
      user_id: userA.id,
      name: "BREAKFAST",
      name_normalized: "breakfast",
      color: "leaf",
    });
    expect(dupCustomErr).not.toBeNull();

    const { error: userBCustomErr } = await userB.client.from("tags").insert({
      user_id: userB.id,
      name: "Breakfast",
      name_normalized: "breakfast",
      color: "bubblegum",
    });
    expect(userBCustomErr).toBeNull();
  });

  it("enforces unit and pinch constraints directly and in save_dish RPC", async () => {
    const { data: baseDish, error: dishErr } = await userA.client
      .from("dishes")
      .insert({
        user_id: userA.id,
        name: "Constraint Probe",
        name_normalized: "constraint probe",
      })
      .select("id")
      .single();
    expect(dishErr).toBeNull();
    const dishId = baseDish!.id;

    // pinch with quantity != 1 fails
    const { error: badPinchErr } = await userA.client.from("dish_ingredients").insert({
      dish_id: dishId,
      user_id: userA.id,
      position: 0,
      name: "Salt",
      name_normalized: "salt",
      quantity: 2,
      unit: "pinch",
    });
    expect(badPinchErr).not.toBeNull();

    // g with quantity <= 0 fails
    const { error: badZeroErr } = await userA.client.from("dish_ingredients").insert({
      dish_id: dishId,
      user_id: userA.id,
      position: 0,
      name: "Paneer",
      name_normalized: "paneer",
      quantity: 0,
      unit: "g",
    });
    expect(badZeroErr).not.toBeNull();

    // Valid g, ml, pcs, pinch succeed
    const { error: validIngErr } = await userA.client.from("dish_ingredients").insert([
      {
        dish_id: dishId,
        user_id: userA.id,
        position: 0,
        name: "Paneer",
        name_normalized: "paneer",
        quantity: 150,
        unit: "g",
      },
      {
        dish_id: dishId,
        user_id: userA.id,
        position: 1,
        name: "Water",
        name_normalized: "water",
        quantity: 250,
        unit: "ml",
      },
      {
        dish_id: dishId,
        user_id: userA.id,
        position: 2,
        name: "Tomato",
        name_normalized: "tomato",
        quantity: 2,
        unit: "pcs",
      },
      {
        dish_id: dishId,
        user_id: userA.id,
        position: 3,
        name: "Salt",
        name_normalized: "salt",
        quantity: 1,
        unit: "pinch",
      },
    ]);
    expect(validIngErr).toBeNull();

    // save_dish coerces pinch quantity to 1 and preserves image_path across updates
    const { data: rpcDishId, error: rpcErr } = await userA.client.rpc("save_dish", {
      p_name: "Palak Paneer",
      p_name_normalized: "palak paneer",
      p_tag_ids: [SYSTEM_TAG_IDS.HEAVY_MEAL],
      p_ingredients: [
        { name: "Spinach", nameNormalized: "spinach", quantity: 150, unit: "g" },
        { name: "Salt", nameNormalized: "salt", quantity: 5, unit: "pinch" },
      ],
    });
    expect(rpcErr).toBeNull();
    expect(rpcDishId).toBeTruthy();

    const imagePath = `${userA.id}/${rpcDishId}/initial.png`;
    await userA.client.from("dishes").update({ image_path: imagePath }).eq("id", rpcDishId!);

    const { error: rpcUpdateErr } = await userA.client.rpc("save_dish", {
      p_dish_id: rpcDishId!,
      p_name: "Palak Paneer Updated",
      p_name_normalized: "palak paneer updated",
      p_tag_ids: [SYSTEM_TAG_IDS.LIGHT_MEAL],
      p_ingredients: [{ name: "Salt", nameNormalized: "salt", quantity: 3, unit: "pinch" }],
    });
    expect(rpcUpdateErr).toBeNull();

    const { data: updatedDish } = await userA.client
      .from("dishes")
      .select("name, image_path, dish_ingredients(quantity, unit), dish_tags(tag_id)")
      .eq("id", rpcDishId!)
      .single();
    expect(updatedDish?.name).toBe("Palak Paneer Updated");
    expect(updatedDish?.image_path).toBe(imagePath);
    expect(updatedDish?.dish_ingredients).toEqual([{ quantity: 1, unit: "pinch" }]);
    expect(updatedDish?.dish_tags).toEqual([{ tag_id: SYSTEM_TAG_IDS.LIGHT_MEAL }]);
  });

  it("isolates all tables, composite FKs, RPCs, and dish-images storage between User A and User B", async () => {
    const { data: aCustomTag } = await userA.client
      .from("tags")
      .insert({
        user_id: userA.id,
        name: "Post Workout",
        name_normalized: "post workout",
        color: "grape",
      })
      .select("id")
      .single();
    const tagAId = aCustomTag!.id;

    const { data: dishAId } = await userA.client.rpc("save_dish", {
      p_name: "Isolation Bowl",
      p_name_normalized: "isolation bowl",
      p_tag_ids: [tagAId],
      p_ingredients: [{ name: "Oats", nameNormalized: "oats", quantity: 80, unit: "g" }],
    });

    const { data: tplAId } = await userA.client.rpc("save_template", {
      p_name: "User A Plan Template",
      p_name_normalized: "user a plan template",
      p_is_default: false,
      p_tag_ids: [tagAId],
    });

    const { data: planAId } = await userA.client.rpc("create_meal_plan", {
      p_plan: {
        name: "User A Week",
        timeframe: "week",
        numDays: 7,
        startDate: "2026-12-01",
        peopleCount: 2,
        templateId: tplAId,
        seed: 42,
      },
      p_slots: [
        {
          dayIndex: 0,
          position: 0,
          tagId: tagAId,
          tagName: "Post Workout",
          dishId: dishAId,
        },
      ],
    });

    const objectPath = `${userA.id}/${dishAId}/photo.png`;
    const { error: uploadAErr } = await userA.client.storage
      .from("dish-images")
      .upload(objectPath, VALID_1X1_PNG, { contentType: "image/png" });
    expect(uploadAErr).toBeNull();
    uploadedPaths.push(objectPath);

    // User A can sign their own object.
    const { data: signedA, error: signAErr } = await userA.client.storage
      .from("dish-images")
      .createSignedUrl(objectPath, 60);
    expect(signAErr).toBeNull();
    expect(signedA?.signedUrl).toContain("dish-images");

    // User B cannot SELECT any of User A's rows.
    const { data: bSeesProfileA } = await userB.client
      .from("profiles")
      .select("id")
      .eq("id", userA.id);
    const { data: bSeesTagA } = await userB.client.from("tags").select("id").eq("id", tagAId);
    const { data: bSeesDishA } = await userB.client.from("dishes").select("id").eq("id", dishAId!);
    const { data: bSeesIngA } = await userB.client
      .from("dish_ingredients")
      .select("id")
      .eq("dish_id", dishAId!);
    const { data: bSeesDishTagA } = await userB.client
      .from("dish_tags")
      .select("tag_id")
      .eq("dish_id", dishAId!);
    const { data: bSeesTplA } = await userB.client
      .from("meal_templates")
      .select("id")
      .eq("id", tplAId!);
    const { data: bSeesTplSlotsA } = await userB.client
      .from("meal_template_slots")
      .select("id")
      .eq("template_id", tplAId!);
    const { data: bSeesPlanA } = await userB.client
      .from("meal_plans")
      .select("id")
      .eq("id", planAId!);
    const { data: bSeesPlanSlotsA } = await userB.client
      .from("meal_plan_slots")
      .select("id")
      .eq("plan_id", planAId!);

    expect(bSeesProfileA).toEqual([]);
    expect(bSeesTagA).toEqual([]);
    expect(bSeesDishA).toEqual([]);
    expect(bSeesIngA).toEqual([]);
    expect(bSeesDishTagA).toEqual([]);
    expect(bSeesTplA).toEqual([]);
    expect(bSeesTplSlotsA).toEqual([]);
    expect(bSeesPlanA).toEqual([]);
    expect(bSeesPlanSlotsA).toEqual([]);

    // User B cannot UPDATE or DELETE User A's rows.
    const { data: bUpdDishA } = await userB.client
      .from("dishes")
      .update({ name: "Stolen" })
      .eq("id", dishAId!)
      .select("id");
    const { data: bDelPlanA } = await userB.client
      .from("meal_plans")
      .delete()
      .eq("id", planAId!)
      .select("id");
    expect(bUpdDishA).toEqual([]);
    expect(bDelPlanA).toEqual([]);

    const { error: bRpcErr } = await userB.client.rpc("save_dish", {
      p_dish_id: dishAId!,
      p_name: "Hijacked",
      p_name_normalized: "hijacked",
      p_tag_ids: [],
      p_ingredients: [{ name: "Salt", nameNormalized: "salt", quantity: 1, unit: "pinch" }],
    });
    expect(bRpcErr).not.toBeNull();

    // User B cannot attach User A's tag, template, or dish to User B's rows (AC-ISO-02).
    const { data: dishBId } = await userB.client.rpc("save_dish", {
      p_name: "User B Dish",
      p_name_normalized: "user b dish",
      p_tag_ids: [SYSTEM_TAG_IDS.LIGHT_MEAL],
      p_ingredients: [{ name: "Rice", nameNormalized: "rice", quantity: 100, unit: "g" }],
    });

    const { error: attachTagErr } = await userB.client.from("dish_tags").insert({
      dish_id: dishBId!,
      tag_id: tagAId,
      user_id: userB.id,
    });
    expect(attachTagErr).not.toBeNull();

    const { error: attachTplErr } = await userB.client.from("meal_plans").insert({
      user_id: userB.id,
      name: "Hijack Template",
      timeframe: "day",
      num_days: 1,
      start_date: "2026-12-01",
      template_id: tplAId,
      seed: 1,
    });
    expect(attachTplErr).not.toBeNull();

    const { data: planBId } = await userB.client.rpc("create_meal_plan", {
      p_plan: {
        name: "User B Day",
        timeframe: "day",
        num_days: 1,
        start_date: "2026-12-01",
        peopleCount: 1,
        templateId: null,
        seed: 7,
      },
      p_slots: [],
    });

    const { error: attachDishErr } = await userB.client.from("meal_plan_slots").insert({
      plan_id: planBId!,
      user_id: userB.id,
      day_index: 0,
      position: 0,
      tag_id: SYSTEM_TAG_IDS.LIGHT_MEAL,
      tag_name: "Light Meal",
      dish_id: dishAId,
    });
    expect(attachDishErr).not.toBeNull();

    // User B cannot read, list, upload, update, or remove User A's storage objects (AC-ISO-03).
    const { error: bUploadErr } = await userB.client.storage
      .from("dish-images")
      .upload(`${userA.id}/${dishAId}/evil.png`, VALID_1X1_PNG, { contentType: "image/png" });
    expect(bUploadErr).not.toBeNull();

    const { data: bSignedA, error: bSignErr } = await userB.client.storage
      .from("dish-images")
      .createSignedUrl(objectPath, 60);
    expect(bSignedA).toBeNull();
    expect(bSignErr).not.toBeNull();

    const { data: bListA } = await userB.client.storage
      .from("dish-images")
      .list(`${userA.id}/${dishAId}`);
    expect(bListA).toEqual([]);

    const { data: bRemoved } = await userB.client.storage.from("dish-images").remove([objectPath]);
    expect(bRemoved).toEqual([]);
  });

  it("enforces tag-in-use RESTRICT on template slots, graceful slot tag snapshot, and default template promotion", async () => {
    const { data: tagRow } = await userA.client
      .from("tags")
      .insert({
        user_id: userA.id,
        name: "Quick Boil",
        name_normalized: "quick boil",
        color: "sun",
      })
      .select("id")
      .single();
    const customTagId = tagRow!.id;

    const { data: tplId } = await userA.client.rpc("save_template", {
      p_name: "Quick Day",
      p_name_normalized: "quick day",
      p_is_default: true,
      p_tag_ids: [customTagId],
    });

    const { data: planId, error: planErr } = await userA.client.rpc("create_meal_plan", {
      p_plan: {
        name: "Tag Snapshot Plan",
        timeframe: "day",
        numDays: 1,
        startDate: "2026-12-01",
        peopleCount: 1,
        templateId: tplId,
        seed: 9,
      },
      p_slots: [
        {
          dayIndex: 0,
          position: 0,
          tagId: customTagId,
          tagName: "Quick Boil",
          dishId: null,
        },
      ],
    });
    expect(planErr).toBeNull();
    expect(planId).toBeTruthy();

    // Cannot delete customTagId while template slot references it (ON DELETE RESTRICT).
    const { error: restrictErr } = await userA.client.from("tags").delete().eq("id", customTagId);
    expect(restrictErr).not.toBeNull();
    expect(restrictErr?.code).toBe("23503");

    // Remove tag from template, then delete tag -> plan slot keeps tag_name snapshot with tag_id = NULL.
    const { error: updateTplErr } = await userA.client.rpc("save_template", {
      p_template_id: tplId!,
      p_name: "Quick Day",
      p_name_normalized: "quick day",
      p_is_default: true,
      p_tag_ids: [SYSTEM_TAG_IDS.LIGHT_MEAL],
    });
    expect(updateTplErr).toBeNull();

    const { error: delTagErr } = await userA.client.from("tags").delete().eq("id", customTagId);
    expect(delTagErr).toBeNull();

    const { data: survivingSlot } = await userA.client
      .from("meal_plan_slots")
      .select("tag_id, tag_name")
      .eq("plan_id", planId!)
      .single();
    expect(survivingSlot).toEqual({ tag_id: null, tag_name: "Quick Boil" });

    // Deleting the default template promotes remaining template ("Standard day") to default.
    const { error: delDefaultErr } = await userA.client.rpc("delete_template", {
      p_template_id: tplId!,
    });
    expect(delDefaultErr).toBeNull();

    const { data: remainingTemplates } = await userA.client
      .from("meal_templates")
      .select("name, is_default")
      .eq("is_default", true);
    expect(remainingTemplates?.some((t) => t.name === "Standard day")).toBe(true);
  });

  it("preserves meal_plan_slots with dish_id = NULL when dish is deleted, computes end_date, and assigns slots atomically", async () => {
    const { data: dish1 } = await userA.client.rpc("save_dish", {
      p_name: "Dal Tadka",
      p_name_normalized: "dal tadka",
      p_tag_ids: [SYSTEM_TAG_IDS.HEAVY_MEAL],
      p_ingredients: [{ name: "Toor Dal", nameNormalized: "toor dal", quantity: 100, unit: "g" }],
    });
    const { data: dish2 } = await userA.client.rpc("save_dish", {
      p_name: "Jeera Rice",
      p_name_normalized: "jeera rice",
      p_tag_ids: [SYSTEM_TAG_IDS.HEAVY_MEAL],
      p_ingredients: [{ name: "Rice", nameNormalized: "rice", quantity: 120, unit: "g" }],
    });

    const { data: planId } = await userA.client.rpc("create_meal_plan", {
      p_plan: {
        name: "Week Generated EndDate",
        timeframe: "week",
        numDays: 7,
        startDate: "2026-12-01",
        peopleCount: 3,
        templateId: null,
        seed: 100,
      },
      p_slots: [
        {
          dayIndex: 0,
          position: 0,
          tagId: SYSTEM_TAG_IDS.HEAVY_MEAL,
          tagName: "Heavy Meal",
          dishId: dish1,
        },
      ],
    });

    const { data: createdPlan } = await userA.client
      .from("meal_plans")
      .select("start_date, end_date, updated_at, meal_plan_slots(id, dish_id)")
      .eq("id", planId!)
      .single();

    expect(createdPlan?.start_date).toBe("2026-12-01");
    expect(createdPlan?.end_date).toBe("2026-12-07");
    const slotId = createdPlan!.meal_plan_slots[0]!.id;

    // Atomic slot reassignment via assign_slot_dishes.
    const { data: updatedCount, error: assignErr } = await userA.client.rpc("assign_slot_dishes", {
      p_plan_id: planId!,
      p_assignments: [{ slotId, dishId: dish2 }],
      p_seed: 202,
    });
    expect(assignErr).toBeNull();
    expect(updatedCount).toBe(1);

    // Deleting dish2 preserves the slot with dish_id = NULL (ON DELETE SET NULL (dish_id)).
    const { error: delDishErr } = await userA.client.from("dishes").delete().eq("id", dish2!);
    expect(delDishErr).toBeNull();

    const { data: slotAfterDelete } = await userA.client
      .from("meal_plan_slots")
      .select("id, dish_id, tag_name")
      .eq("id", slotId)
      .single();
    expect(slotAfterDelete).toEqual({
      id: slotId,
      dish_id: null,
      tag_name: "Heavy Meal",
    });
  });

  it("cascades all user-owned rows when auth user is deleted", async () => {
    const tempUser = await createSignedInTestUser(admin, "temp-cascade");
    const { data: tempDishId } = await tempUser.client.rpc("save_dish", {
      p_name: "Cascade Dish",
      p_name_normalized: "cascade dish",
      p_tag_ids: [SYSTEM_TAG_IDS.LIGHT_MEAL],
      p_ingredients: [{ name: "Salt", nameNormalized: "salt", quantity: 1, unit: "pinch" }],
    });
    expect(tempDishId).toBeTruthy();

    const { error: delUserErr } = await admin.auth.admin.deleteUser(tempUser.id);
    expect(delUserErr).toBeNull();

    const { data: orphanProfiles } = await admin
      .from("profiles")
      .select("id")
      .eq("id", tempUser.id);
    const { data: orphanDishes } = await admin
      .from("dishes")
      .select("id")
      .eq("user_id", tempUser.id);
    const { data: orphanTemplates } = await admin
      .from("meal_templates")
      .select("id")
      .eq("user_id", tempUser.id);

    expect(orphanProfiles).toEqual([]);
    expect(orphanDishes).toEqual([]);
    expect(orphanTemplates).toEqual([]);
  });
});
