import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { LIMITS } from "@/lib/constants";
import {
  aggregateGrocery,
  type GroceryDishIngredientInput,
  type GroceryDishInput,
} from "@/lib/domain/grocery";
import type { CheckedGroceryKeysDTO, GroceryDTO } from "@/types/api";
import type { Database } from "@/types/database";

const DISH_ID_CHUNK_SIZE = 100;

async function loadIngredientsByDishId(
  supabase: SupabaseClient<Database>,
  userId: string,
  dishIds: readonly string[],
): Promise<Map<string, GroceryDishInput>> {
  const dishesById = new Map<string, GroceryDishInput>();
  if (dishIds.length === 0) {
    return dishesById;
  }

  const mutableMap = new Map<string, GroceryDishIngredientInput[]>();
  const chunks: string[][] = [];
  for (let i = 0; i < dishIds.length; i += DISH_ID_CHUNK_SIZE) {
    chunks.push(dishIds.slice(i, i + DISH_ID_CHUNK_SIZE));
  }

  const results = await Promise.all(
    chunks.map((chunk) =>
      supabase
        .from("dish_ingredients")
        .select("dish_id, name, quantity, unit, position")
        .eq("user_id", userId)
        .in("dish_id", chunk)
        .order("position", { ascending: true }),
    ),
  );

  for (const res of results) {
    if (res.error) {
      throw new AppError("INTERNAL", "Unable to load dish ingredients.");
    }
    for (const row of res.data ?? []) {
      const list = mutableMap.get(row.dish_id) ?? [];
      list.push({
        name: row.name,
        quantity: Number(row.quantity),
        unit: row.unit,
      });
      mutableMap.set(row.dish_id, list);
    }
  }

  for (const dishId of dishIds) {
    dishesById.set(dishId, {
      ingredients: mutableMap.get(dishId) ?? [],
    });
  }

  return dishesById;
}

/**
 * Computes the aggregated gross grocery list for an owned meal plan (NN-01, NN-05..NN-08).
 * Optional `peopleOverride` scales quantities transiently without persisting to the plan.
 */
export async function getPlanGrocery(
  supabase: SupabaseClient<Database>,
  userId: string,
  planId: string,
  peopleOverride?: number,
): Promise<GroceryDTO> {
  const { data: planRow, error: planError } = await supabase
    .from("meal_plans")
    .select("id, people_count, checked_grocery_keys")
    .eq("id", planId)
    .eq("user_id", userId)
    .maybeSingle();

  if (planError) {
    throw new AppError("INTERNAL", "Unable to load meal plan.");
  }
  if (!planRow) {
    throw new AppError("NOT_FOUND", "Plan not found.");
  }

  const { data: slotRows, error: slotsError } = await supabase
    .from("meal_plan_slots")
    .select("dish_id")
    .eq("plan_id", planId)
    .eq("user_id", userId)
    .order("day_index", { ascending: true })
    .order("position", { ascending: true });

  if (slotsError) {
    throw new AppError("INTERNAL", "Unable to load meal plan slots.");
  }

  const distinctDishIds = Array.from(
    new Set(
      (slotRows ?? [])
        .map((slot) => slot.dish_id)
        .filter((dishId): dishId is string => dishId !== null),
    ),
  );

  const dishesById = await loadIngredientsByDishId(supabase, userId, distinctDishIds);
  const peopleCount = peopleOverride ?? planRow.people_count;
  const checkedSet = new Set(planRow.checked_grocery_keys ?? []);

  const aggregated = aggregateGrocery(
    (slotRows ?? []).map((slot) => ({ dishId: slot.dish_id })),
    dishesById,
    peopleCount,
    checkedSet,
  );

  return {
    planId: planRow.id,
    ...aggregated,
  };
}

/**
 * Persists checked grocery keys on an owned meal plan, pruning any keys not present in the
 * plan's current aggregated grocery items (docs/03 §6.7).
 */
export async function updateCheckedGroceryKeys(
  supabase: SupabaseClient<Database>,
  userId: string,
  planId: string,
  keys: readonly string[],
): Promise<CheckedGroceryKeysDTO> {
  const grocery = await getPlanGrocery(supabase, userId, planId);
  const validKeys = new Set(grocery.items.map((item) => item.key));

  const pruned: string[] = [];
  const seen = new Set<string>();
  for (const key of keys) {
    if (validKeys.has(key) && !seen.has(key)) {
      seen.add(key);
      pruned.push(key);
      if (pruned.length >= LIMITS.CHECKED_KEYS_MAX) {
        break;
      }
    }
  }

  const { error: updateError } = await supabase
    .from("meal_plans")
    .update({ checked_grocery_keys: pruned })
    .eq("id", planId)
    .eq("user_id", userId);

  if (updateError) {
    throw new AppError("INTERNAL", "Unable to save grocery check-offs.");
  }

  return { keys: pruned };
}
