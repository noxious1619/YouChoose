import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import {
  mapPlanSummaryToDTO,
  mapPlanToDTO,
  mapSlotToDTO,
  mapTagToRef,
  type PlanDbRow,
  type PlanSlotDbRow,
} from "@/lib/api/mappers";
import { LIMITS, TIMEFRAME_DAYS, type PlanTimeframe } from "@/lib/constants";
import { autoName } from "@/lib/domain/dates";
import {
  assignDishes,
  buildPools,
  computeWarnings,
  mulberry32,
  pickReplacement,
  type GeneratorSlotInput,
  type GeneratorTagMeta,
} from "@/lib/domain/generator";
import { signDishImageUrls } from "@/lib/services/dishes.service";
import type {
  GeneratePlanResponseDTO,
  PlanDTO,
  PlanSlotDishRef,
  PlanSummaryDTO,
  RerollSlotResponseDTO,
  SlotDTO,
  TagRef,
} from "@/types/api";
import type { Database } from "@/types/database";

export interface GeneratePlanInput {
  timeframe: PlanTimeframe;
  startDate: string;
  templateId: string;
  peopleCount: number;
  name: string | null;
}

export interface UpdatePlanInput {
  name?: string;
  peopleCount?: number;
  startDate?: string;
}

function randomSeed31(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] ?? 1) & 0x7fffffff;
}

async function loadDishTagPools(supabase: SupabaseClient<Database>, userId: string) {
  const [dishesResult, dishTagsResult] = await Promise.all([
    supabase.from("dishes").select("id").eq("user_id", userId),
    supabase.from("dish_tags").select("dish_id, tag_id").eq("user_id", userId),
  ]);

  if (dishesResult.error || dishTagsResult.error) {
    throw new AppError("INTERNAL", "Unable to load recipe pools.");
  }

  const tagsByDish = new Map<string, string[]>();
  for (const row of dishTagsResult.data ?? []) {
    const arr = tagsByDish.get(row.dish_id) ?? [];
    arr.push(row.tag_id);
    tagsByDish.set(row.dish_id, arr);
  }

  const dishes = (dishesResult.data ?? []).map((dish) => ({
    id: dish.id,
    tagIds: tagsByDish.get(dish.id) ?? [],
  }));

  return buildPools(dishes);
}

async function loadVisibleTagMaps(supabase: SupabaseClient<Database>, userId: string) {
  const { data: tagRows, error } = await supabase
    .from("tags")
    .select("id, user_id, name, color, system_rank")
    .or(`user_id.is.null,user_id.eq.${userId}`);

  if (error) {
    throw new AppError("INTERNAL", "Unable to load tags.");
  }

  const tagRefs = new Map<string, TagRef>();
  const generatorMeta = new Map<string, GeneratorTagMeta>();

  for (const row of tagRows ?? []) {
    tagRefs.set(row.id, mapTagToRef(row));
    generatorMeta.set(row.id, {
      id: row.id,
      name: row.name,
      systemRank: row.system_rank,
    });
  }

  return { tagRefs, generatorMeta };
}

async function hydratePlan(
  supabase: SupabaseClient<Database>,
  userId: string,
  planRow: PlanDbRow,
): Promise<PlanDTO> {
  const { data: slotRows, error: slotErr } = await supabase
    .from("meal_plan_slots")
    .select("id, day_index, position, tag_id, tag_name, dish_id")
    .eq("plan_id", planRow.id)
    .eq("user_id", userId)
    .order("day_index", { ascending: true })
    .order("position", { ascending: true });

  if (slotErr) {
    throw new AppError("INTERNAL", "Unable to load meal plan slots.");
  }

  const slots = (slotRows ?? []) as PlanSlotDbRow[];
  const tagIds = Array.from(
    new Set(slots.map((s) => s.tag_id).filter((id): id is string => id !== null)),
  );
  const dishIds = Array.from(
    new Set(slots.map((s) => s.dish_id).filter((id): id is string => id !== null)),
  );

  const [tagsResult, dishesResult] = await Promise.all([
    tagIds.length > 0
      ? supabase.from("tags").select("id, name, color").in("id", tagIds)
      : Promise.resolve({ data: [], error: null }),
    dishIds.length > 0
      ? supabase
          .from("dishes")
          .select("id, name, image_path")
          .eq("user_id", userId)
          .in("id", dishIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (tagsResult.error || dishesResult.error) {
    throw new AppError("INTERNAL", "Unable to load meal plan references.");
  }

  const tagMap = new Map<string, TagRef>();
  for (const tag of tagsResult.data ?? []) {
    tagMap.set(tag.id, mapTagToRef(tag));
  }

  const dishRows = dishesResult.data ?? [];
  const signedUrls = await signDishImageUrls(
    supabase,
    dishRows.map((d) => d.image_path),
  );

  const dishMap = new Map<string, PlanSlotDishRef>();
  for (const dish of dishRows) {
    dishMap.set(dish.id, {
      id: dish.id,
      name: dish.name,
      imageUrl: dish.image_path ? (signedUrls.get(dish.image_path) ?? null) : null,
    });
  }

  const mappedSlots: SlotDTO[] = slots.map((row) =>
    mapSlotToDTO(
      row,
      row.tag_id ? (tagMap.get(row.tag_id) ?? null) : null,
      row.dish_id ? (dishMap.get(row.dish_id) ?? null) : null,
    ),
  );

  return mapPlanToDTO(planRow, mappedSlots);
}

async function hydrateSingleSlot(
  supabase: SupabaseClient<Database>,
  userId: string,
  row: PlanSlotDbRow,
): Promise<SlotDTO> {
  const [tagResult, dishResult] = await Promise.all([
    row.tag_id
      ? supabase.from("tags").select("id, name, color").eq("id", row.tag_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    row.dish_id
      ? supabase
          .from("dishes")
          .select("id, name, image_path")
          .eq("id", row.dish_id)
          .eq("user_id", userId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (tagResult.error || dishResult.error) {
    throw new AppError("INTERNAL", "Unable to load meal slot.");
  }

  let dishRef: PlanSlotDishRef | null = null;
  if (dishResult.data) {
    const signed = await signDishImageUrls(supabase, [dishResult.data.image_path]);
    dishRef = {
      id: dishResult.data.id,
      name: dishResult.data.name,
      imageUrl: dishResult.data.image_path
        ? (signed.get(dishResult.data.image_path) ?? null)
        : null,
    };
  }

  const tagRef = tagResult.data ? mapTagToRef(tagResult.data) : null;
  return mapSlotToDTO(row, tagRef, dishRef);
}

/**
 * Lists all meal plans for the user ordered by `updated_at DESC` (`GET /api/v1/plans`, docs/03 §6.5).
 */
export async function listPlans(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<PlanSummaryDTO[]> {
  const { data: planRows, error: plansErr } = await supabase
    .from("meal_plans")
    .select("id, name, timeframe, start_date, end_date, num_days, people_count, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (plansErr) {
    throw new AppError("INTERNAL", "Unable to load meal plans.");
  }

  const plans = planRows ?? [];
  if (plans.length === 0) {
    return [];
  }

  const planIds = plans.map((p) => p.id);
  const { data: slotRows, error: slotsErr } = await supabase
    .from("meal_plan_slots")
    .select("plan_id, dish_id")
    .eq("user_id", userId)
    .in("plan_id", planIds);

  if (slotsErr) {
    throw new AppError("INTERNAL", "Unable to summarize meal plans.");
  }

  const counts = new Map<string, { filledSlots: number; emptySlots: number }>();
  for (const row of slotRows ?? []) {
    const entry = counts.get(row.plan_id) ?? { filledSlots: 0, emptySlots: 0 };
    if (row.dish_id === null) {
      entry.emptySlots += 1;
    } else {
      entry.filledSlots += 1;
    }
    counts.set(row.plan_id, entry);
  }

  return plans.map((plan) =>
    mapPlanSummaryToDTO(plan, counts.get(plan.id) ?? { filledSlots: 0, emptySlots: 0 }),
  );
}

/**
 * Generates and atomically persists a Day/Week/Month meal plan (`POST /api/v1/plans/generate`, docs/03 §6.5).
 */
export async function generatePlan(
  supabase: SupabaseClient<Database>,
  userId: string,
  body: GeneratePlanInput,
): Promise<GeneratePlanResponseDTO> {
  const { data: templateRow, error: tplErr } = await supabase
    .from("meal_templates")
    .select("id")
    .eq("id", body.templateId)
    .eq("user_id", userId)
    .maybeSingle();

  if (tplErr) {
    throw new AppError("INTERNAL", "Unable to verify template.");
  }
  if (!templateRow) {
    throw new AppError("NOT_FOUND", "Template not found.");
  }

  const [{ data: templateSlots, error: tplSlotsErr }, poolData, tagMaps, countResult] =
    await Promise.all([
      supabase
        .from("meal_template_slots")
        .select("position, tag_id")
        .eq("template_id", body.templateId)
        .eq("user_id", userId)
        .order("position", { ascending: true }),
      loadDishTagPools(supabase, userId),
      loadVisibleTagMaps(supabase, userId),
      supabase
        .from("meal_plans")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
    ]);

  if (tplSlotsErr || countResult.error) {
    throw new AppError("INTERNAL", "Unable to prepare meal plan generation.");
  }

  const orderedTplSlots = templateSlots ?? [];
  if (orderedTplSlots.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Selected template has no meal slots.");
  }

  if (poolData.allDishIds.length === 0) {
    throw new AppError("NO_DISHES_AVAILABLE", "Add at least one dish before generating a plan.");
  }

  if ((countResult.count ?? 0) >= LIMITS.PLANS_PER_USER_MAX) {
    throw new AppError(
      "LIMIT_REACHED",
      `You've reached the limit of ${LIMITS.PLANS_PER_USER_MAX} plans. Delete one to add another.`,
      { limit: "plans", max: LIMITS.PLANS_PER_USER_MAX },
    );
  }

  const numDays = TIMEFRAME_DAYS[body.timeframe];
  const slotsChrono: GeneratorSlotInput[] = [];
  for (let dayIndex = 0; dayIndex < numDays; dayIndex += 1) {
    for (let position = 0; position < orderedTplSlots.length; position += 1) {
      const tplSlot = orderedTplSlots[position];
      if (!tplSlot) continue;
      slotsChrono.push({
        dayIndex,
        position,
        tagId: tplSlot.tag_id,
        dishId: null,
      });
    }
  }

  const seed = randomSeed31();
  const rng = mulberry32(seed);
  const assigned = assignDishes(slotsChrono, poolData.pools, poolData.allDishIds, rng, "all");

  const pSlots = assigned.map((slot) => ({
    dayIndex: slot.dayIndex,
    position: slot.position,
    tagId: slot.tagId,
    tagName: slot.tagId ? (tagMaps.tagRefs.get(slot.tagId)?.name ?? "Meal") : "Meal",
    dishId: slot.dishId,
  }));

  const planName = body.name ?? autoName(body.timeframe, body.startDate);

  const { data: createdId, error: rpcErr } = await supabase.rpc("create_meal_plan", {
    p_plan: {
      name: planName,
      timeframe: body.timeframe,
      numDays,
      startDate: body.startDate,
      peopleCount: body.peopleCount,
      templateId: body.templateId,
      seed,
    },
    p_slots: pSlots,
  });

  if (rpcErr || !createdId) {
    if (rpcErr?.code === "23514" && rpcErr.details?.includes("plans:100")) {
      throw new AppError(
        "LIMIT_REACHED",
        `You've reached the limit of ${LIMITS.PLANS_PER_USER_MAX} plans. Delete one to add another.`,
        { limit: "plans", max: LIMITS.PLANS_PER_USER_MAX },
      );
    }
    throw new AppError("INTERNAL", "Unable to generate meal plan.");
  }

  const plan = await getPlanById(supabase, userId, createdId);
  const warnings = computeWarnings(assigned, poolData.pools, tagMaps.generatorMeta);
  return { plan, warnings };
}

/**
 * Fetches one meal plan with hydrated days, slots, live tags, and signed dish image URLs.
 */
export async function getPlanById(
  supabase: SupabaseClient<Database>,
  userId: string,
  planId: string,
): Promise<PlanDTO> {
  const { data: planRow, error } = await supabase
    .from("meal_plans")
    .select(
      "id, name, timeframe, start_date, end_date, num_days, people_count, template_id, seed, created_at, updated_at",
    )
    .eq("id", planId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new AppError("INTERNAL", "Unable to load meal plan.");
  }
  if (!planRow) {
    throw new AppError("NOT_FOUND", "Plan not found.");
  }

  return hydratePlan(supabase, userId, planRow as PlanDbRow);
}

/**
 * Updates `name`, `people_count`, and/or `start_date` (`end_date` is recomputed automatically in Postgres).
 */
export async function updatePlan(
  supabase: SupabaseClient<Database>,
  userId: string,
  planId: string,
  body: UpdatePlanInput,
): Promise<PlanDTO> {
  const patch: Database["public"]["Tables"]["meal_plans"]["Update"] = {};
  if (body.name !== undefined) patch.name = body.name;
  if (body.peopleCount !== undefined) patch.people_count = body.peopleCount;
  if (body.startDate !== undefined) patch.start_date = body.startDate;

  const { data: updatedRow, error } = await supabase
    .from("meal_plans")
    .update(patch)
    .eq("id", planId)
    .eq("user_id", userId)
    .select(
      "id, name, timeframe, start_date, end_date, num_days, people_count, template_id, seed, created_at, updated_at",
    )
    .maybeSingle();

  if (error) {
    throw new AppError("INTERNAL", "Unable to update meal plan.");
  }
  if (!updatedRow) {
    throw new AppError("NOT_FOUND", "Plan not found.");
  }

  return hydratePlan(supabase, userId, updatedRow as PlanDbRow);
}

/**
 * Deletes a meal plan and cascades its slots (`DELETE /api/v1/plans/[id]`).
 */
export async function deletePlan(
  supabase: SupabaseClient<Database>,
  userId: string,
  planId: string,
): Promise<void> {
  const { data: deleted, error } = await supabase
    .from("meal_plans")
    .delete()
    .eq("id", planId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new AppError("INTERNAL", "Unable to delete meal plan.");
  }
  if (!deleted) {
    throw new AppError("NOT_FOUND", "Plan not found.");
  }
}

/**
 * Reshuffles either `"all"` slots (with a new seed) or `"empty"` slots only via `assign_slot_dishes` RPC.
 */
export async function reshufflePlan(
  supabase: SupabaseClient<Database>,
  userId: string,
  planId: string,
  scope: "all" | "empty",
): Promise<GeneratePlanResponseDTO> {
  const { data: planRow, error: planErr } = await supabase
    .from("meal_plans")
    .select(
      "id, name, timeframe, start_date, end_date, num_days, people_count, template_id, seed, created_at, updated_at",
    )
    .eq("id", planId)
    .eq("user_id", userId)
    .maybeSingle();

  if (planErr) {
    throw new AppError("INTERNAL", "Unable to load meal plan.");
  }
  if (!planRow) {
    throw new AppError("NOT_FOUND", "Plan not found.");
  }

  const [{ data: slotRows, error: slotsErr }, poolData, tagMaps] = await Promise.all([
    supabase
      .from("meal_plan_slots")
      .select("id, day_index, position, tag_id, dish_id")
      .eq("plan_id", planId)
      .eq("user_id", userId)
      .order("day_index", { ascending: true })
      .order("position", { ascending: true }),
    loadDishTagPools(supabase, userId),
    loadVisibleTagMaps(supabase, userId),
  ]);

  if (slotsErr) {
    throw new AppError("INTERNAL", "Unable to load meal slots.");
  }

  const currentSlots: Array<GeneratorSlotInput & { id: string }> = (slotRows ?? []).map((row) => ({
    id: row.id,
    dayIndex: row.day_index,
    position: row.position,
    tagId: row.tag_id,
    dishId: row.dish_id,
  }));

  const nextSeed = randomSeed31();
  const rng = mulberry32(nextSeed);
  const assigned = assignDishes(currentSlots, poolData.pools, poolData.allDishIds, rng, scope);

  const originalById = new Map(currentSlots.map((s) => [s.id, s.dishId]));
  const changedAssignments = assigned
    .filter((s) => originalById.get(s.id) !== s.dishId)
    .map((s) => ({ slotId: s.id, dishId: s.dishId }));

  if (changedAssignments.length > 0 || scope === "all") {
    const { error: rpcErr } = await supabase.rpc("assign_slot_dishes", {
      p_plan_id: planId,
      p_assignments: changedAssignments,
      p_seed: scope === "all" ? nextSeed : undefined,
    });

    if (rpcErr) {
      if (rpcErr.code === "P0002" || rpcErr.message?.includes("NOT_FOUND")) {
        throw new AppError("NOT_FOUND", "Plan not found.");
      }
      throw new AppError("INTERNAL", "Unable to reshuffle meal plan.");
    }
  }

  const plan = await getPlanById(supabase, userId, planId);
  const warnings = computeWarnings(assigned, poolData.pools, tagMaps.generatorMeta);
  return { plan, warnings };
}

/**
 * Swaps or clears the dish assigned to one meal slot (`PATCH /api/v1/plans/[id]/slots/[slotId]`).
 * Accepts any dish owned by the user regardless of tags (`AC-EDIT-01`).
 */
export async function updatePlanSlotDish(
  supabase: SupabaseClient<Database>,
  userId: string,
  planId: string,
  slotId: string,
  dishId: string | null,
): Promise<{ slot: SlotDTO }> {
  const { data: existingSlot, error: fetchErr } = await supabase
    .from("meal_plan_slots")
    .select("id")
    .eq("id", slotId)
    .eq("plan_id", planId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchErr) {
    throw new AppError("INTERNAL", "Unable to verify meal slot.");
  }
  if (!existingSlot) {
    throw new AppError("NOT_FOUND", "Meal slot not found.");
  }

  if (dishId !== null) {
    const { data: dishRow, error: dishErr } = await supabase
      .from("dishes")
      .select("id")
      .eq("id", dishId)
      .eq("user_id", userId)
      .maybeSingle();

    if (dishErr) {
      throw new AppError("INTERNAL", "Unable to verify dish.");
    }
    if (!dishRow) {
      throw new AppError("INVALID_REFERENCE", "That dish no longer exists.", { field: "dishId" });
    }
  }

  const { data: updatedSlot, error: updateErr } = await supabase
    .from("meal_plan_slots")
    .update({ dish_id: dishId })
    .eq("id", slotId)
    .eq("plan_id", planId)
    .eq("user_id", userId)
    .select("id, day_index, position, tag_id, tag_name, dish_id")
    .single();

  if (updateErr || !updatedSlot) {
    throw new AppError("INTERNAL", "Unable to update meal slot.");
  }

  const slot = await hydrateSingleSlot(supabase, userId, updatedSlot as PlanSlotDbRow);
  return { slot };
}

/**
 * Picks a new non-repeating dish for one meal slot (`POST /api/v1/plans/[id]/slots/[slotId]/reroll`, docs/03 §5.5).
 */
export async function rerollPlanSlot(
  supabase: SupabaseClient<Database>,
  userId: string,
  planId: string,
  slotId: string,
): Promise<RerollSlotResponseDTO> {
  const [{ data: slotRows, error: slotsErr }, poolData] = await Promise.all([
    supabase
      .from("meal_plan_slots")
      .select("id, day_index, position, tag_id, tag_name, dish_id")
      .eq("plan_id", planId)
      .eq("user_id", userId)
      .order("day_index", { ascending: true })
      .order("position", { ascending: true }),
    loadDishTagPools(supabase, userId),
  ]);

  if (slotsErr) {
    throw new AppError("INTERNAL", "Unable to load meal slots.");
  }

  const ordered = (slotRows ?? []) as PlanSlotDbRow[];
  const targetIndex = ordered.findIndex((row) => row.id === slotId);
  if (targetIndex === -1) {
    throw new AppError("NOT_FOUND", "Meal slot not found.");
  }

  const slotsChrono: GeneratorSlotInput[] = ordered.map((row) => ({
    id: row.id,
    dayIndex: row.day_index,
    position: row.position,
    tagId: row.tag_id,
    dishId: row.dish_id,
  }));

  const replacement = pickReplacement(
    slotsChrono,
    targetIndex,
    poolData.pools,
    poolData.allDishIds,
    Math.random,
  );

  let finalRow = ordered[targetIndex]!;
  if (replacement.changed) {
    const { data: updatedRow, error: updateErr } = await supabase
      .from("meal_plan_slots")
      .update({ dish_id: replacement.dishId })
      .eq("id", slotId)
      .eq("plan_id", planId)
      .eq("user_id", userId)
      .select("id, day_index, position, tag_id, tag_name, dish_id")
      .single();

    if (updateErr || !updatedRow) {
      throw new AppError("INTERNAL", "Unable to save rerolled dish.");
    }
    finalRow = updatedRow as PlanSlotDbRow;
  }

  const slot = await hydrateSingleSlot(supabase, userId, finalRow);
  return {
    slot,
    rerolled: replacement.changed,
    ...(replacement.reason ? { reason: replacement.reason } : {}),
  };
}

/**
 * Deletes a single meal slot while preserving position gaps (`DELETE /api/v1/plans/[id]/slots/[slotId]`, docs/03 §6.6).
 */
export async function deletePlanSlot(
  supabase: SupabaseClient<Database>,
  userId: string,
  planId: string,
  slotId: string,
): Promise<void> {
  const { data: deleted, error } = await supabase
    .from("meal_plan_slots")
    .delete()
    .eq("id", slotId)
    .eq("plan_id", planId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new AppError("INTERNAL", "Unable to remove meal slot.");
  }
  if (!deleted) {
    throw new AppError("NOT_FOUND", "Meal slot not found.");
  }
}

/**
 * Appends a meal slot to a given `dayIndex` (max 12/day) and auto-fills it using `pickReplacement` (docs/03 §5.6).
 */
export async function addDaySlot(
  supabase: SupabaseClient<Database>,
  userId: string,
  planId: string,
  dayIndex: number,
  tagId: string,
): Promise<{ slot: SlotDTO }> {
  const [{ data: planRow, error: planErr }, { data: tagRow, error: tagErr }] = await Promise.all([
    supabase
      .from("meal_plans")
      .select("id, num_days")
      .eq("id", planId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("tags")
      .select("id, name, color")
      .eq("id", tagId)
      .or(`user_id.is.null,user_id.eq.${userId}`)
      .maybeSingle(),
  ]);

  if (planErr || tagErr) {
    throw new AppError("INTERNAL", "Unable to verify meal plan or tag.");
  }
  if (!planRow || dayIndex < 0 || dayIndex >= planRow.num_days) {
    throw new AppError("NOT_FOUND", "Plan day not found.");
  }
  if (!tagRow) {
    throw new AppError("INVALID_REFERENCE", "Selected tag no longer exists.", { field: "tagId" });
  }

  const [{ data: slotRows, error: slotsErr }, poolData] = await Promise.all([
    supabase
      .from("meal_plan_slots")
      .select("id, day_index, position, tag_id, dish_id")
      .eq("plan_id", planId)
      .eq("user_id", userId)
      .order("day_index", { ascending: true })
      .order("position", { ascending: true }),
    loadDishTagPools(supabase, userId),
  ]);

  if (slotsErr) {
    throw new AppError("INTERNAL", "Unable to load meal slots.");
  }

  const existing = slotRows ?? [];
  const sameDay = existing.filter((s) => s.day_index === dayIndex);
  if (sameDay.length >= LIMITS.SLOTS_PER_PLAN_DAY_MAX) {
    throw new AppError(
      "LIMIT_REACHED",
      `You've reached the limit of ${LIMITS.SLOTS_PER_PLAN_DAY_MAX} meals for a single day.`,
      { limit: "slotsPerDay", max: LIMITS.SLOTS_PER_PLAN_DAY_MAX },
    );
  }

  const nextPosition = sameDay.length > 0 ? Math.max(...sameDay.map((s) => s.position)) + 1 : 0;

  const virtualSlot: GeneratorSlotInput = {
    dayIndex,
    position: nextPosition,
    tagId: tagRow.id,
    dishId: null,
  };

  const virtualChrono: GeneratorSlotInput[] = [
    ...existing.map((row) => ({
      dayIndex: row.day_index,
      position: row.position,
      tagId: row.tag_id,
      dishId: row.dish_id,
    })),
    virtualSlot,
  ].sort((a, b) => a.dayIndex - b.dayIndex || a.position - b.position);

  const insertedIndex = virtualChrono.indexOf(virtualSlot);
  const autoFill = pickReplacement(
    virtualChrono,
    insertedIndex,
    poolData.pools,
    poolData.allDishIds,
    Math.random,
  );

  const { data: insertedRow, error: insertErr } = await supabase
    .from("meal_plan_slots")
    .insert({
      plan_id: planId,
      user_id: userId,
      day_index: dayIndex,
      position: nextPosition,
      tag_id: tagRow.id,
      tag_name: tagRow.name,
      dish_id: autoFill.dishId,
    })
    .select("id, day_index, position, tag_id, tag_name, dish_id")
    .single();

  if (insertErr || !insertedRow) {
    throw new AppError("INTERNAL", "Unable to add meal slot.");
  }

  const slot = await hydrateSingleSlot(supabase, userId, insertedRow as PlanSlotDbRow);
  return { slot };
}
