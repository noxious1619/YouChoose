import type { WarningDTO } from "@/types/api";

const NAME_COLLATOR = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
});

export type Rng = () => number;

export interface GeneratorSlotInput {
  id?: string;
  dayIndex: number;
  position: number;
  tagId: string | null;
  dishId: string | null;
}

export interface PickDishContext {
  usedToday: ReadonlySet<string>;
  lastForTag: string | null;
  prevDish: string | null;
  useCount: Readonly<Record<string, number>>;
}

export interface GeneratorTagMeta {
  id: string;
  name: string;
  systemRank: number | null;
}

export interface PickReplacementResult {
  dishId: string | null;
  changed: boolean;
  reason?: "EMPTY_POOL" | "ONLY_ONE_DISH";
}

function sortStringsAsc(values: readonly string[]): string[] {
  return [...values].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Deterministic 32-bit seeded PRNG (Mulberry32) per docs/03 §3.4.
 */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Picks an integer index in `[0, n)` from an RNG yielding floats in `[0, 1)` (docs/03 §3.4).
 */
export function pickIndex(rng: Rng, n: number): number {
  if (n <= 0) {
    throw new RangeError("pickIndex requires n > 0");
  }
  const idx = Math.floor(rng() * n);
  if (idx < 0) return 0;
  if (idx >= n) return n - 1;
  return idx;
}

/**
 * Builds deterministic tag -> dishId[] pools and sorted `allDishIds` (docs/03 §5.1).
 */
export function buildPools(dishes: readonly { id: string; tagIds: readonly string[] }[]): {
  pools: Map<string, string[]>;
  allDishIds: string[];
} {
  const pools = new Map<string, string[]>();
  const allSet = new Set<string>();

  for (const dish of dishes) {
    allSet.add(dish.id);
    for (const tagId of dish.tagIds) {
      let arr = pools.get(tagId);
      if (arr === undefined) {
        arr = [];
        pools.set(tagId, arr);
      }
      if (!arr.includes(dish.id)) {
        arr.push(dish.id);
      }
    }
  }

  for (const [tagId, list] of pools) {
    pools.set(tagId, sortStringsAsc(list));
  }

  return {
    pools,
    allDishIds: sortStringsAsc(Array.from(allSet)),
  };
}

/**
 * Chooses one dish from a non-empty ascending pool using anti-repeat tiers T1..T4
 * and minimum use-count tie breaking (docs/03 §5.2).
 */
export function pickDish(poolAsc: readonly string[], ctx: PickDishContext, rng: Rng): string {
  if (poolAsc.length === 0) {
    throw new RangeError("pickDish requires a non-empty pool");
  }

  const tiers: Array<(dishId: string) => boolean> = [
    (d) => !ctx.usedToday.has(d) && d !== ctx.lastForTag && d !== ctx.prevDish,
    (d) => !ctx.usedToday.has(d) && d !== ctx.lastForTag,
    (d) => d !== ctx.lastForTag,
    () => true,
  ];

  for (const rule of tiers) {
    const cands = poolAsc.filter(rule);
    if (cands.length > 0) {
      let minUse = Number.POSITIVE_INFINITY;
      for (const d of cands) {
        const count = ctx.useCount[d] ?? 0;
        if (count < minUse) minUse = count;
      }
      const best = cands.filter((d) => (ctx.useCount[d] ?? 0) === minUse);
      const chosen = best[pickIndex(rng, best.length)];
      if (chosen !== undefined) return chosen;
    }
  }

  const fallback = poolAsc[0];
  if (fallback === undefined) {
    throw new Error("Unexpected empty pool fallback");
  }
  return fallback;
}

/**
 * Assigns dishes across slots in chronological order for plan generation,
 * reshuffle `"all"`, or reshuffle `"empty"` (docs/03 §5.3).
 */
export function assignDishes<T extends GeneratorSlotInput>(
  slotsChrono: readonly T[],
  pools: ReadonlyMap<string, readonly string[]>,
  allDishIds: readonly string[],
  rng: Rng,
  mode: "all" | "empty",
): Array<T & { dishId: string | null }> {
  const ordered = [...slotsChrono].sort(
    (a, b) => a.dayIndex - b.dayIndex || a.position - b.position,
  );
  const sortedAll = sortStringsAsc(allDishIds);

  const useCount: Record<string, number> = {};
  const lastForTag: Record<string, string> = {};
  let prevDish: string | null = null;
  let usedToday = new Set<string>();
  let currentDay: number | null = null;

  const out: Array<T & { dishId: string | null }> = [];

  for (const slot of ordered) {
    if (slot.dayIndex !== currentDay) {
      usedToday = new Set<string>();
      currentDay = slot.dayIndex;
    }

    const key = slot.tagId ?? "*";
    const pool = slot.tagId === null ? sortedAll : sortStringsAsc(pools.get(slot.tagId) ?? []);

    let dish: string | null;
    if (mode === "empty" && slot.dishId !== null) {
      dish = slot.dishId;
    } else if (pool.length === 0) {
      dish = null;
    } else {
      dish = pickDish(
        pool,
        {
          usedToday,
          lastForTag: lastForTag[key] ?? null,
          prevDish,
          useCount,
        },
        rng,
      );
    }

    out.push({ ...slot, dishId: dish });

    if (dish !== null) {
      useCount[dish] = (useCount[dish] ?? 0) + 1;
      usedToday.add(dish);
      lastForTag[key] = dish;
      prevDish = dish;
    }
  }

  return out;
}

/**
 * Computes EMPTY_TAG_POOL and SINGLE_DISH_REPEATS warnings ordered by systemRank, then name (docs/03 §5.4).
 */
export function computeWarnings(
  slots: readonly { tagId: string | null }[],
  pools: ReadonlyMap<string, readonly string[]>,
  tagLookup: ReadonlyMap<string, GeneratorTagMeta>,
): WarningDTO[] {
  const counts = new Map<string, number>();
  for (const slot of slots) {
    if (slot.tagId === null) continue;
    counts.set(slot.tagId, (counts.get(slot.tagId) ?? 0) + 1);
  }

  const grouped = Array.from(counts.entries()).map(([tagId, affectedSlots]) => ({
    tagId,
    affectedSlots,
    meta: tagLookup.get(tagId),
  }));

  grouped.sort((a, b) => {
    const rankA = a.meta?.systemRank ?? Number.MAX_SAFE_INTEGER;
    const rankB = b.meta?.systemRank ?? Number.MAX_SAFE_INTEGER;
    if (rankA !== rankB) return rankA - rankB;
    const nameA = a.meta?.name ?? "";
    const nameB = b.meta?.name ?? "";
    const nameCmp = NAME_COLLATOR.compare(nameA, nameB);
    if (nameCmp !== 0) return nameCmp;
    return a.tagId < b.tagId ? -1 : a.tagId > b.tagId ? 1 : 0;
  });

  const warnings: WarningDTO[] = [];
  for (const group of grouped) {
    const size = pools.get(group.tagId)?.length ?? 0;
    const tagName = group.meta?.name ?? "";
    if (size === 0) {
      warnings.push({
        code: "EMPTY_TAG_POOL",
        tagId: group.tagId,
        tagName,
        poolSize: 0,
        affectedSlots: group.affectedSlots,
      });
    } else if (size === 1 && group.affectedSlots > 1) {
      warnings.push({
        code: "SINGLE_DISH_REPEATS",
        tagId: group.tagId,
        tagName,
        poolSize: 1,
        affectedSlots: group.affectedSlots,
      });
    }
  }

  return warnings;
}

/**
 * Picks a replacement dish for slot `targetIndex` inside chronological `slotsChrono`
 * using anti-repeat tiers R1..R4 (docs/03 §5.5).
 */
export function pickReplacement(
  slotsChrono: readonly GeneratorSlotInput[],
  targetIndex: number,
  pools: ReadonlyMap<string, readonly string[]>,
  allDishIds: readonly string[],
  rng: Rng,
): PickReplacementResult {
  const target = slotsChrono[targetIndex];
  if (target === undefined) {
    throw new RangeError(`targetIndex ${targetIndex} out of bounds`);
  }

  const key = target.tagId ?? "*";
  const pool = sortStringsAsc(target.tagId === null ? allDishIds : (pools.get(target.tagId) ?? []));
  const current = target.dishId;

  if (pool.length === 0) {
    return { dishId: current, changed: false, reason: "EMPTY_POOL" };
  }

  const base = pool.filter((d) => d !== current);
  if (base.length === 0) {
    return { dishId: current, changed: false, reason: "ONLY_ONE_DISH" };
  }

  const prevSlot = slotsChrono[targetIndex - 1]?.dishId ?? null;
  const nextSlot = slotsChrono[targetIndex + 1]?.dishId ?? null;

  let prevSame: string | null = null;
  for (let j = targetIndex - 1; j >= 0; j -= 1) {
    const slot = slotsChrono[j];
    if (slot !== undefined && (slot.tagId ?? "*") === key && slot.dishId !== null) {
      prevSame = slot.dishId;
      break;
    }
  }

  let nextSame: string | null = null;
  for (let j = targetIndex + 1; j < slotsChrono.length; j += 1) {
    const slot = slotsChrono[j];
    if (slot !== undefined && (slot.tagId ?? "*") === key && slot.dishId !== null) {
      nextSame = slot.dishId;
      break;
    }
  }

  const sameDay = new Set<string>();
  const useCount: Record<string, number> = {};
  for (let j = 0; j < slotsChrono.length; j += 1) {
    if (j === targetIndex) continue;
    const slot = slotsChrono[j];
    if (slot === undefined || slot.dishId === null) continue;
    if (slot.dayIndex === target.dayIndex) {
      sameDay.add(slot.dishId);
    }
    useCount[slot.dishId] = (useCount[slot.dishId] ?? 0) + 1;
  }

  const tiers: Array<(dishId: string) => boolean> = [
    (d) => !sameDay.has(d) && d !== prevSlot && d !== nextSlot && d !== prevSame && d !== nextSame,
    (d) => !sameDay.has(d) && d !== prevSame && d !== nextSame,
    (d) => d !== prevSame && d !== nextSame,
    () => true,
  ];

  for (const rule of tiers) {
    const cands = base.filter(rule);
    if (cands.length > 0) {
      let minUse = Number.POSITIVE_INFINITY;
      for (const d of cands) {
        const count = useCount[d] ?? 0;
        if (count < minUse) minUse = count;
      }
      const best = cands.filter((d) => (useCount[d] ?? 0) === minUse);
      const chosen = best[pickIndex(rng, best.length)];
      if (chosen !== undefined) {
        return { dishId: chosen, changed: true };
      }
    }
  }

  return { dishId: base[0] ?? null, changed: true };
}
