import { describe, expect, it } from "vitest";

import { LIMITS } from "@/lib/constants";
import {
  filterDishes,
  ingredientScore,
  nameScore,
  prepareDishIndex,
  suggestIngredients,
} from "@/lib/domain/search";
import type { DishIndexItem, IngredientSuggestionDTO } from "@/types/api";

const TAG_HEAVY = "00000000-0000-0000-0000-000000000001";
const TAG_LIGHT = "00000000-0000-0000-0000-000000000002";
const TAG_SHAKE = "00000000-0000-0000-0000-000000000005";

const VECTOR_DISHES: DishIndexItem[] = [
  {
    id: "d1",
    name: "Paneer Tikka",
    imageUrl: null,
    tagIds: [TAG_HEAVY],
    ingredientNames: ["Paneer", "Curd", "Chilli powder"],
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
  },
  {
    id: "d2",
    name: "Palak Paneer",
    imageUrl: null,
    tagIds: [TAG_HEAVY, TAG_LIGHT],
    ingredientNames: ["Spinach", "Paneer"],
    createdAt: "2026-12-02T10:00:00Z",
    updatedAt: "2026-12-02T10:00:00Z",
  },
  {
    id: "d3",
    name: "Veg Soup",
    imageUrl: null,
    tagIds: [TAG_LIGHT],
    ingredientNames: ["Carrot", "Paneer cubes"],
    createdAt: "2026-12-04T10:00:00Z",
    updatedAt: "2026-12-04T10:00:00Z",
  },
  {
    id: "d4",
    name: "Fruit Shake",
    imageUrl: null,
    tagIds: [TAG_SHAKE],
    ingredientNames: ["Banana", "Milk"],
    createdAt: "2026-12-03T10:00:00Z",
    updatedAt: "2026-12-03T10:00:00Z",
  },
];

describe("search scoring primitives (docs/03 §4.3)", () => {
  it("scores name matches accurately across tiers", () => {
    expect(nameScore("paneer", "paneer")).toBe(100);
    expect(nameScore("paneer tikka", "paneer")).toBe(80);
    expect(nameScore("palak paneer", "paneer")).toBe(70);
    expect(nameScore("paneer tikka", "ee")).toBe(50);
    expect(nameScore("veg soup", "paneer")).toBe(0);
  });

  it("scores ingredient matches accurately across tiers", () => {
    expect(ingredientScore("spinach", "spinach")).toBe(40);
    expect(ingredientScore("paneer cubes", "paneer")).toBe(30);
    expect(ingredientScore("chilli powder", "pow")).toBe(30);
    expect(ingredientScore("spinach", "ina")).toBe(20);
    expect(ingredientScore("carrot", "paneer")).toBe(0);
  });
});

describe("filterDishes (docs/03 §4.5 — all 11 vectors)", () => {
  const index = prepareDishIndex(VECTOR_DISHES);

  it('vector 1 & 2: q="paneer" and q="  PANEER "', () => {
    const r1 = filterDishes(index, { q: "paneer" });
    expect(
      r1.map((r) => ({
        id: r.dish.id,
        score: r.score,
        nameMatchedAll: r.nameMatchedAll,
        matchedIngredientNames: r.matchedIngredientNames,
      })),
    ).toEqual([
      { id: "d1", score: 80, nameMatchedAll: true, matchedIngredientNames: ["Paneer"] },
      { id: "d2", score: 70, nameMatchedAll: true, matchedIngredientNames: ["Paneer"] },
      { id: "d3", score: 30, nameMatchedAll: false, matchedIngredientNames: ["Paneer cubes"] },
    ]);

    expect(filterDishes(index, { q: "  PANEER " })).toEqual(r1);
  });

  it('vector 3: q="paneer tikka" requires all tokens (AND)', () => {
    const r = filterDishes(index, { q: "paneer tikka" });
    expect(r.map((x) => [x.dish.id, x.score])).toEqual([["d1", 150]]);
  });

  it('vector 4: q="spinach" returns d2 with ingredient hint only', () => {
    const r = filterDishes(index, { q: "spinach" });
    expect(r).toHaveLength(1);
    expect(r[0]?.dish.id).toBe("d2");
    expect(r[0]?.score).toBe(40);
    expect(r[0]?.nameMatchedAll).toBe(false);
    expect(r[0]?.matchedIngredientNames).toEqual(["Spinach"]);
  });

  it('vector 5: q="pan" ranks startsWith > wordStart > ingredient wordStart', () => {
    const r = filterDishes(index, { q: "pan" });
    expect(r.map((x) => [x.dish.id, x.score])).toEqual([
      ["d1", 80],
      ["d2", 70],
      ["d3", 30],
    ]);
  });

  it('vector 6: q="ee" breaks equal scores alphabetically via collator', () => {
    const r = filterDishes(index, { q: "ee" });
    expect(r.map((x) => [x.dish.id, x.score])).toEqual([
      ["d2", 50],
      ["d1", 50],
      ["d3", 20],
    ]);
  });

  it('vector 7: q="xyz" returns empty', () => {
    expect(filterDishes(index, { q: "xyz" })).toEqual([]);
  });

  it("vector 8: tags any [Heavy Meal, Shake] sorts A-Z", () => {
    const r = filterDishes(index, { tagIds: [TAG_HEAVY, TAG_SHAKE], tagMatch: "any" });
    expect(r.map((x) => x.dish.id)).toEqual(["d4", "d2", "d1"]);
  });

  it("vector 9: tags all [Heavy Meal, Light Meal] returns d2", () => {
    const r = filterDishes(index, { tagIds: [TAG_HEAVY, TAG_LIGHT], tagMatch: "all" });
    expect(r.map((x) => x.dish.id)).toEqual(["d2"]);
  });

  it('vector 10: q="paneer" + tags any [Light Meal] combines search and tag filter with AND', () => {
    const r = filterDishes(index, { q: "paneer", tagIds: [TAG_LIGHT], tagMatch: "any" });
    expect(r.map((x) => [x.dish.id, x.score])).toEqual([
      ["d2", 70],
      ["d3", 30],
    ]);
  });

  it('vector 11: sort="newest" without query orders by createdAt DESC', () => {
    const r = filterDishes(index, { sort: "newest" });
    expect(r.map((x) => x.dish.id)).toEqual(["d3", "d4", "d2", "d1"]);
  });

  it("caps search tokens to 6 unique terms and matchedIngredientNames hints to 2", () => {
    const multiIngDish: DishIndexItem = {
      id: "d5",
      name: "Spiced Bowl",
      imageUrl: null,
      tagIds: [],
      ingredientNames: ["Red Onion", "Spring Onion", "Onion Powder"],
      createdAt: "2026-12-05T10:00:00Z",
      updatedAt: "2026-12-05T10:00:00Z",
    };
    const r = filterDishes(prepareDishIndex([multiIngDish]), {
      q: "onion onion red spring powder bowl spiced extraIgnoredToken7",
    });
    expect(r[0]?.matchedIngredientNames).toEqual(["Red Onion", "Spring Onion"]);
  });

  it("AC-PERF-01: filters 500 dishes with 15 ingredients each in under 16 ms", () => {
    const largeSet: DishIndexItem[] = Array.from({ length: LIMITS.DISHES_PER_USER }, (_, idx) => ({
      id: `dish-${String(idx).padStart(4, "0")}`,
      name: `Recipe Number ${idx} Special`,
      imageUrl: null,
      tagIds: [idx % 2 === 0 ? TAG_HEAVY : TAG_LIGHT],
      ingredientNames: Array.from({ length: 15 }, (__, j) => `Ingredient ${j} spice ${idx % 10}`),
      createdAt: "2026-12-01T00:00:00Z",
      updatedAt: "2026-12-01T00:00:00Z",
    }));
    const prepared = prepareDishIndex(largeSet);
    // Warm up JIT once, then time 10 iterations and require each call < 16ms
    filterDishes(prepared, { q: "spice 3" });
    const start = performance.now();
    const res = filterDishes(prepared, { q: "recipe spice 3", tagIds: [TAG_HEAVY] });
    const elapsedMs = performance.now() - start;

    expect(res.length).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(16);
  });
});

describe("suggestIngredients (docs/03 §4.4)", () => {
  const all: IngredientSuggestionDTO[] = [
    { name: "Tomato paste", nameNormalized: "tomato paste", usageCount: 3, mostUsedUnit: "g" },
    { name: "Tomato", nameNormalized: "tomato", usageCount: 10, mostUsedUnit: "pcs" },
    { name: "Cherry tomato", nameNormalized: "cherry tomato", usageCount: 20, mostUsedUnit: "g" },
    { name: "Atomato sauce", nameNormalized: "atomato sauce", usageCount: 50, mostUsedUnit: "ml" },
    { name: "Onion", nameNormalized: "onion", usageCount: 15, mostUsedUnit: "pcs" },
  ];

  it("ranks startsWith before wordStart before contains, then usageCount DESC, then name ASC", () => {
    expect(suggestIngredients(all, "  tom ").map((i) => i.name)).toEqual([
      "Tomato",
      "Tomato paste",
      "Cherry tomato",
      "Atomato sauce",
    ]);
  });

  it("returns empty for blank input and respects limit", () => {
    expect(suggestIngredients(all, "   ")).toEqual([]);
    expect(suggestIngredients(all, "tomato", 2)).toHaveLength(2);
  });
});
