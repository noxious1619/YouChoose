import { UNIT_ORDER, type IngredientUnit } from "@/lib/constants";
import { displayName, normalize } from "@/lib/domain/normalize";
import type { AggregateGroceryResult } from "@/types/api";

const NAME_COLLATOR = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
});

export interface GrocerySlotInput {
  dishId: string | null;
}

export interface GroceryDishIngredientInput {
  name: string;
  quantity: number;
  unit: IngredientUnit;
}

export interface GroceryDishInput {
  ingredients: readonly GroceryDishIngredientInput[];
}

interface GroceryAccumulatorEntry {
  key: string;
  nameNorm: string;
  name: string;
  unit: IngredientUnit;
  baseMilli: number;
  isPinch: boolean;
}

function getDishEntry(
  dishesById: ReadonlyMap<string, GroceryDishInput> | Readonly<Record<string, GroceryDishInput>>,
  dishId: string,
): GroceryDishInput | undefined {
  if (dishesById instanceof Map) {
    return dishesById.get(dishId);
  }
  const record = dishesById as Readonly<Record<string, GroceryDishInput>>;
  return Object.hasOwn(record, dishId) ? record[dishId] : undefined;
}

/**
 * Computes gross ingredient totals across chronological plan slots (NN-05, NN-06, NN-07, NN-08)
 * using exact integer thousandths arithmetic (docs/03 §7.2).
 */
export function aggregateGrocery(
  slotsChrono: readonly GrocerySlotInput[],
  dishesById: ReadonlyMap<string, GroceryDishInput> | Readonly<Record<string, GroceryDishInput>>,
  peopleCount: number,
  checkedKeys: ReadonlySet<string>,
): AggregateGroceryResult {
  const acc = new Map<string, GroceryAccumulatorEntry>();
  const usedDishes = new Set<string>();
  let filledSlots = 0;
  let emptySlots = 0;

  for (const slot of slotsChrono) {
    if (slot.dishId === null) {
      emptySlots += 1;
      continue;
    }
    const dish = getDishEntry(dishesById, slot.dishId);
    if (dish === undefined) {
      emptySlots += 1;
      continue;
    }

    filledSlots += 1;
    usedDishes.add(slot.dishId);

    for (const ing of dish.ingredients) {
      const nameNorm = normalize(ing.name);
      if (nameNorm.length === 0) continue;

      const key = `${nameNorm}|${ing.unit}`;
      let entry = acc.get(key);
      if (entry === undefined) {
        entry = {
          key,
          nameNorm,
          name: displayName(ing.name),
          unit: ing.unit,
          baseMilli: 0,
          isPinch: ing.unit === "pinch",
        };
        acc.set(key, entry);
      }

      if (ing.unit === "pinch") {
        // NN-06: presence only, never accumulate or scale
        entry.isPinch = true;
      } else {
        entry.baseMilli += Math.round(ing.quantity * 1000);
      }
    }
  }

  const sorted = Array.from(acc.values()).sort((a, b) => {
    const nameCmp = NAME_COLLATOR.compare(a.nameNorm, b.nameNorm);
    if (nameCmp !== 0) return nameCmp;
    return UNIT_ORDER.indexOf(a.unit) - UNIT_ORDER.indexOf(b.unit);
  });

  return {
    peopleCount,
    items: sorted.map((entry) => ({
      key: entry.key,
      name: entry.name,
      unit: entry.unit,
      baseQuantity: entry.isPinch ? null : entry.baseMilli / 1000,
      quantity: entry.isPinch ? null : (entry.baseMilli * peopleCount) / 1000,
      checked: checkedKeys.has(entry.key),
    })),
    stats: {
      itemCount: sorted.length,
      dishCount: usedDishes.size,
      filledSlots,
      emptySlots,
    },
  };
}
