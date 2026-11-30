import { describe, expect, it } from "vitest";

import {
  assignDishes,
  buildPools,
  computeWarnings,
  mulberry32,
  pickDish,
  pickIndex,
  pickReplacement,
  type GeneratorSlotInput,
  type GeneratorTagMeta,
} from "@/lib/domain/generator";

const TAG_LIGHT = "00000000-0000-0000-0000-000000000002";
const TAG_HEAVY = "00000000-0000-0000-0000-000000000001";
const TAG_EMPTY = "00000000-0000-0000-0000-000000000003";

const TAG_LOOKUP = new Map<string, GeneratorTagMeta>([
  [TAG_HEAVY, { id: TAG_HEAVY, name: "Heavy Meal", systemRank: 1 }],
  [TAG_LIGHT, { id: TAG_LIGHT, name: "Light Meal", systemRank: 2 }],
  [TAG_EMPTY, { id: TAG_EMPTY, name: "Heavy Snack", systemRank: 3 }],
]);

function makeTemplateSlots(
  numDays: number,
  tagIds: readonly (string | null)[],
): GeneratorSlotInput[] {
  const slots: GeneratorSlotInput[] = [];
  for (let dayIndex = 0; dayIndex < numDays; dayIndex += 1) {
    for (let position = 0; position < tagIds.length; position += 1) {
      slots.push({
        id: `slot-${dayIndex}-${position}`,
        dayIndex,
        position,
        tagId: tagIds[position] ?? null,
        dishId: null,
      });
    }
  }
  return slots;
}

describe("mulberry32 & pickIndex (docs/03 §3.4)", () => {
  it("produces deterministic floats in [0, 1) and maps to integer indices", () => {
    const rng1 = mulberry32(42);
    const rng2 = mulberry32(42);
    const seq1 = Array.from({ length: 10 }, () => rng1());
    const seq2 = Array.from({ length: 10 }, () => rng2());
    expect(seq1).toEqual(seq2);
    for (const v of seq1) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }

    expect(pickIndex(() => 0, 5)).toBe(0);
    expect(pickIndex(() => 0.999999, 5)).toBe(4);
  });
});

describe("generator vectors G1, G2, G3 (docs/03 §5.8)", () => {
  it("Vector G1: deterministic [Light, Heavy] over 3 days with rng=() => 0", () => {
    const pools = new Map<string, string[]>([
      [TAG_LIGHT, ["a", "b", "c"]],
      [TAG_HEAVY, ["x", "y"]],
    ]);
    const allDishIds = ["a", "b", "c", "x", "y"];
    const slots = makeTemplateSlots(3, [TAG_LIGHT, TAG_HEAVY]);

    const assigned = assignDishes(slots, pools, allDishIds, () => 0, "all");
    expect(assigned.map((s) => [s.dayIndex, s.position, s.dishId])).toEqual([
      [0, 0, "a"],
      [0, 1, "x"],
      [1, 0, "b"],
      [1, 1, "y"],
      [2, 0, "c"],
      [2, 1, "x"],
    ]);
  });

  it("Vector G2: empty tag pool yields null slots and EMPTY_TAG_POOL warning", () => {
    const pools = new Map<string, string[]>([[TAG_LIGHT, ["a", "b"]]]);
    const allDishIds = ["a", "b"];
    const slots = makeTemplateSlots(2, [TAG_LIGHT, TAG_EMPTY]);

    const assigned = assignDishes(slots, pools, allDishIds, () => 0, "all");
    expect(assigned.filter((s) => s.tagId === TAG_EMPTY).every((s) => s.dishId === null)).toBe(
      true,
    );

    const warnings = computeWarnings(assigned, pools, TAG_LOOKUP);
    expect(warnings).toEqual([
      {
        code: "EMPTY_TAG_POOL",
        tagId: TAG_EMPTY,
        tagName: "Heavy Snack",
        poolSize: 0,
        affectedSlots: 2,
      },
    ]);
  });

  it("Vector G3: single-dish pool repeats via T4 and emits SINGLE_DISH_REPEATS", () => {
    const pools = new Map<string, string[]>([[TAG_HEAVY, ["x"]]]);
    const allDishIds = ["x"];
    const slots = makeTemplateSlots(1, [TAG_HEAVY, TAG_HEAVY]);

    const assigned = assignDishes(slots, pools, allDishIds, () => 0, "all");
    expect(assigned.map((s) => s.dishId)).toEqual(["x", "x"]);

    const warnings = computeWarnings(assigned, pools, TAG_LOOKUP);
    expect(warnings).toEqual([
      {
        code: "SINGLE_DISH_REPEATS",
        tagId: TAG_HEAVY,
        tagName: "Heavy Meal",
        poolSize: 1,
        affectedSlots: 2,
      },
    ]);
  });

  it("orders warnings by systemRank ASC then tag name ASC, ignoring null tag slots", () => {
    const customTag = "00000000-0000-0000-0000-000000000099";
    const tags = new Map(TAG_LOOKUP);
    tags.set(customTag, { id: customTag, name: "Breakfast", systemRank: null });
    const pools = new Map<string, string[]>([[TAG_HEAVY, ["x"]]]);
    const slots = makeTemplateSlots(2, [null, customTag, TAG_HEAVY]);

    const warnings = computeWarnings(slots, pools, tags);
    expect(warnings.map((w) => w.tagName)).toEqual(["Heavy Meal", "Breakfast"]);
  });

  it("pickDish enforces T1..T4 anti-repeat fallback tiers", () => {
    // T1 filters out usedToday, prevDish, and lastForTag
    const d1 = pickDish(
      ["a", "b", "c"],
      { usedToday: new Set(["a"]), prevDish: "b", lastForTag: "b", useCount: {} },
      () => 0,
    );
    expect(d1).toBe("c");

    // T2: all remaining are prevDish but one is not usedToday and not lastForTag
    const d2 = pickDish(
      ["a", "b"],
      { usedToday: new Set(["a"]), prevDish: "b", lastForTag: "a", useCount: {} },
      () => 0,
    );
    expect(d2).toBe("b");

    // T3: all usedToday, still avoid lastForTag
    const d3 = pickDish(
      ["a", "b"],
      { usedToday: new Set(["a", "b"]), prevDish: "b", lastForTag: "b", useCount: {} },
      () => 0,
    );
    expect(d3).toBe("a");
  });
});

describe("generator property tests (docs/03 §5.8 — 200 runs each)", () => {
  it("satisfies properties 1–6 across 200 seeded runs", () => {
    const tagList = [TAG_HEAVY, TAG_LIGHT, TAG_EMPTY];
    let diffSeedOutputs = 0;

    for (let run = 0; run < 200; run += 1) {
      const rngSetup = mulberry32(run + 1);
      // Create 8..16 dishes with random tags (TAG_EMPTY stays empty on odd runs to cover empty pools too)
      const numDishes = 8 + pickIndex(rngSetup, 9);
      const dishes = Array.from({ length: numDishes }, (_, i) => {
        const assignedTags: string[] = [];
        for (const t of tagList) {
          if (t === TAG_EMPTY && run % 2 === 1) continue;
          if (rngSetup() > 0.35) assignedTags.push(t);
        }
        return { id: `dish-${String(i).padStart(2, "0")}`, tagIds: assignedTags };
      });
      // Ensure TAG_HEAVY and TAG_LIGHT each have at least 2 dishes for property checks
      if (dishes[0] && dishes[1]) {
        dishes[0].tagIds = Array.from(new Set([...dishes[0].tagIds, TAG_HEAVY, TAG_LIGHT]));
        dishes[1].tagIds = Array.from(new Set([...dishes[1].tagIds, TAG_HEAVY, TAG_LIGHT]));
      }

      const { pools, allDishIds } = buildPools(dishes);
      const dishTagSet = new Map(dishes.map((d) => [d.id, new Set(d.tagIds)]));
      const template = Array.from({ length: 4 }, () => {
        const idx = pickIndex(rngSetup, 4);
        return idx === 3 ? null : (tagList[idx] ?? TAG_HEAVY);
      });
      const slots = makeTemplateSlots(7, template);

      const outA = assignDishes(slots, pools, allDishIds, mulberry32(run * 97 + 1), "all");
      const outA2 = assignDishes(slots, pools, allDishIds, mulberry32(run * 97 + 1), "all");
      const outB = assignDishes(slots, pools, allDishIds, mulberry32(run * 97 + 99991), "all");

      // Property 4: Same seed + input => identical output; different seeds usually differ
      expect(outA).toEqual(outA2);
      if (JSON.stringify(outA) !== JSON.stringify(outB)) {
        diffSeedOutputs += 1;
      }

      // Property 1 & Property 2: dish carries slot tag & pool>=2 => no consecutive same-tag repeat
      const lastByTag = new Map<string, string>();
      for (const s of outA) {
        if (s.dishId !== null) {
          if (s.tagId !== null) {
            expect(dishTagSet.get(s.dishId)?.has(s.tagId)).toBe(true);
          }
          const key = s.tagId ?? "*";
          const pool = s.tagId === null ? allDishIds : (pools.get(s.tagId) ?? []);
          if (pool.length >= 2) {
            expect(s.dishId).not.toBe(lastByTag.get(key));
          }
          lastByTag.set(key, s.dishId);
        }
      }

      // Property 3: Single tag, pool >= 2 => max(useCount) - min(useCount) <= 1
      const singleTagPool = pools.get(TAG_HEAVY) ?? [];
      if (singleTagPool.length >= 2) {
        const singleTagSlots = makeTemplateSlots(5, [TAG_HEAVY]);
        const singleOut = assignDishes(
          singleTagSlots,
          pools,
          allDishIds,
          mulberry32(run + 500),
          "all",
        );
        const counts = new Map<string, number>(singleTagPool.map((d) => [d, 0]));
        for (const s of singleOut) {
          if (s.dishId) counts.set(s.dishId, (counts.get(s.dishId) ?? 0) + 1);
        }
        const vals = Array.from(counts.values());
        expect(Math.max(...vals) - Math.min(...vals)).toBeLessThanOrEqual(1);
      }

      // Property 5: mode "empty" never changes a non-null slot
      const partiallyFilled = outA.map((s, idx) => (idx % 3 === 0 ? { ...s, dishId: null } : s));
      const filledEmpty = assignDishes(
        partiallyFilled,
        pools,
        allDishIds,
        mulberry32(run + 777),
        "empty",
      );
      for (let i = 0; i < partiallyFilled.length; i += 1) {
        const orig = partiallyFilled[i]!;
        const next = filledEmpty[i]!;
        if (orig.dishId !== null) {
          expect(next.dishId).toBe(orig.dishId);
        }
      }

      // Property 6: pickReplacement never returns current unless pool size <= 1
      const targetIdx = pickIndex(rngSetup, outA.length);
      const rep = pickReplacement(outA, targetIdx, pools, allDishIds, mulberry32(run + 333));
      const targetSlot = outA[targetIdx]!;
      const targetPool =
        targetSlot.tagId === null ? allDishIds : (pools.get(targetSlot.tagId) ?? []);
      if (targetPool.length >= 2 || (targetPool.length === 1 && targetSlot.dishId === null)) {
        expect(rep.changed).toBe(true);
        expect(rep.dishId).not.toBeNull();
        expect(rep.dishId).not.toBe(targetSlot.dishId);
      } else if (targetPool.length === 1) {
        expect(rep).toEqual({ dishId: targetSlot.dishId, changed: false, reason: "ONLY_ONE_DISH" });
      } else {
        expect(rep).toEqual({ dishId: targetSlot.dishId, changed: false, reason: "EMPTY_POOL" });
      }
    }

    expect(diffSeedOutputs).toBeGreaterThan(150);
  });

  it("Property 7: generates a 30-day Month plan with 12 slots/day in under 50 ms", () => {
    const dishes = Array.from({ length: 60 }, (_, i) => ({
      id: `d-${String(i).padStart(3, "0")}`,
      tagIds: [i % 2 === 0 ? TAG_HEAVY : TAG_LIGHT],
    }));
    const { pools, allDishIds } = buildPools(dishes);
    const template = Array.from({ length: 12 }, (_, i) => (i % 2 === 0 ? TAG_HEAVY : TAG_LIGHT));
    const slots = makeTemplateSlots(30, template);

    const start = performance.now();
    const out = assignDishes(slots, pools, allDishIds, mulberry32(123456), "all");
    const elapsedMs = performance.now() - start;

    expect(out).toHaveLength(360);
    expect(elapsedMs).toBeLessThan(50);
  });
});
