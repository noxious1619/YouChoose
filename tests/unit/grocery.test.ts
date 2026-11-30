import { describe, expect, it } from "vitest";

import {
  aggregateGrocery,
  type GroceryDishInput,
  type GrocerySlotInput,
} from "@/lib/domain/grocery";

describe("aggregateGrocery (docs/03 §7.5 & §7.6)", () => {
  it("Vector A: worked example with dual units, pinch deduplication, scaling, and order", () => {
    const dishesById = new Map<string, GroceryDishInput>([
      [
        "A",
        {
          ingredients: [
            { name: "Paneer", quantity: 100, unit: "g" },
            { name: "Tomato", quantity: 1, unit: "pcs" },
            { name: "Salt", quantity: 1, unit: "pinch" },
            { name: "Olive oil", quantity: 5, unit: "ml" },
          ],
        },
      ],
      [
        "B",
        {
          ingredients: [
            { name: "Tomato", quantity: 150, unit: "g" },
            { name: "Salt", quantity: 1, unit: "pinch" },
            { name: "Water", quantity: 250, unit: "ml" },
          ],
        },
      ],
    ]);

    const slots: GrocerySlotInput[] = [{ dishId: "A" }, { dishId: "B" }, { dishId: "A" }];
    const result = aggregateGrocery(slots, dishesById, 3, new Set());

    expect(result.peopleCount).toBe(3);
    expect(result.stats).toEqual({
      itemCount: 6,
      dishCount: 2,
      filledSlots: 3,
      emptySlots: 0,
    });
    expect(result.items).toEqual([
      {
        key: "olive oil|ml",
        name: "Olive oil",
        unit: "ml",
        baseQuantity: 10,
        quantity: 30,
        checked: false,
      },
      {
        key: "paneer|g",
        name: "Paneer",
        unit: "g",
        baseQuantity: 200,
        quantity: 600,
        checked: false,
      },
      {
        key: "salt|pinch",
        name: "Salt",
        unit: "pinch",
        baseQuantity: null,
        quantity: null,
        checked: false,
      },
      {
        key: "tomato|g",
        name: "Tomato",
        unit: "g",
        baseQuantity: 150,
        quantity: 450,
        checked: false,
      },
      {
        key: "tomato|pcs",
        name: "Tomato",
        unit: "pcs",
        baseQuantity: 2,
        quantity: 6,
        checked: false,
      },
      {
        key: "water|ml",
        name: "Water",
        unit: "ml",
        baseQuantity: 250,
        quantity: 750,
        checked: false,
      },
    ]);
  });

  it("Vector B: merges different spellings via normalize() and keeps earliest chronological displayName", () => {
    const dishesById = new Map<string, GroceryDishInput>([
      ["d1", { ingredients: [{ name: "  tomato ", quantity: 100, unit: "g" }] }],
      ["d2", { ingredients: [{ name: "Tomato", quantity: 50, unit: "g" }] }],
    ]);
    const res = aggregateGrocery([{ dishId: "d1" }, { dishId: "d2" }], dishesById, 1, new Set());
    expect(res.items).toEqual([
      {
        key: "tomato|g",
        name: "Tomato",
        unit: "g",
        baseQuantity: 150,
        quantity: 150,
        checked: false,
      },
    ]);
  });

  it("Vector C: uses exact integer thousandths arithmetic (0.1 * 3 = 0.3)", () => {
    const dishesById = new Map<string, GroceryDishInput>([
      ["d1", { ingredients: [{ name: "Saffron", quantity: 0.1, unit: "g" }] }],
    ]);
    const slots: GrocerySlotInput[] = [{ dishId: "d1" }, { dishId: "d1" }, { dishId: "d1" }];
    const p1 = aggregateGrocery(slots, dishesById, 1, new Set());
    const p3 = aggregateGrocery(slots, dishesById, 3, new Set());

    expect(p1.items[0]?.baseQuantity).toBe(0.3);
    expect(p1.items[0]?.quantity).toBe(0.3);
    expect(p3.items[0]?.quantity).toBe(0.9);
  });

  it("Vector D: deduplicates pinch items across many dishes and ignores peopleCount", () => {
    const dishesById = new Map<string, GroceryDishInput>([
      ["d1", { ingredients: [{ name: "salt", quantity: 1, unit: "pinch" }] }],
      ["d2", { ingredients: [{ name: "Salt", quantity: 1, unit: "pinch" }] }],
    ]);
    const slots: GrocerySlotInput[] = [
      { dishId: "d1" },
      { dishId: "d2" },
      { dishId: "d1" },
      { dishId: "d2" },
      { dishId: "d1" },
    ];
    const res = aggregateGrocery(slots, dishesById, 4, new Set());
    expect(res.items).toEqual([
      {
        key: "salt|pinch",
        name: "Salt",
        unit: "pinch",
        baseQuantity: null,
        quantity: null,
        checked: false,
      },
    ]);
  });

  it("Vector E, F, G: handles empty slots, repeated dish same day, checked state, and unit ordering", () => {
    const dishesById = new Map<string, GroceryDishInput>([
      [
        "d1",
        {
          ingredients: [
            { name: "Rice", quantity: 80, unit: "g" },
            { name: "Salt", quantity: 1, unit: "pinch" },
            { name: "Oil", quantity: 1, unit: "pinch" },
            { name: "Oil", quantity: 5, unit: "ml" },
            { name: "Oil", quantity: 2, unit: "pcs" },
            { name: "Oil", quantity: 10, unit: "g" },
          ],
        },
      ],
    ]);
    const slots: GrocerySlotInput[] = [
      { dishId: "d1" },
      { dishId: null },
      { dishId: "d1" },
      { dishId: null },
      { dishId: null },
    ];

    const res = aggregateGrocery(slots, dishesById, 1, new Set(["salt|pinch"]));
    expect(res.stats).toEqual({
      itemCount: 6,
      dishCount: 1,
      filledSlots: 2,
      emptySlots: 3,
    });
    expect(res.items.find((i) => i.key === "rice|g")?.quantity).toBe(160);
    expect(res.items.find((i) => i.key === "salt|pinch")?.checked).toBe(true);
    expect(res.items.find((i) => i.key === "oil|ml")?.checked).toBe(false);
    // Oil unit order: g, ml, pcs, pinch (NN-05 & docs/03 §7.2)
    expect(res.items.filter((i) => i.name === "Oil").map((i) => i.unit)).toEqual([
      "g",
      "ml",
      "pcs",
      "pinch",
    ]);
  });
});
