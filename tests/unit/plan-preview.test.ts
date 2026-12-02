import { describe, expect, it } from "vitest";
import { buildPlanSlotPreviews, deriveEmptySlotsBanner } from "@/lib/domain/plan-preview";
import type { PlanDTO, TemplateSlotDTO } from "@/types/api";

describe("buildPlanSlotPreviews (docs/01 S9)", () => {
  const lightTag = { id: "t1", name: "Light Meal", color: "leaf" as const };
  const heavyTag = { id: "t2", name: "Heavy Meal", color: "tomato" as const };
  const shakeTag = { id: "t3", name: "Shake", color: "grape" as const };

  const slots: TemplateSlotDTO[] = [
    { position: 0, tag: lightTag },
    { position: 1, tag: heavyTag },
    { position: 2, tag: shakeTag },
  ];

  it("flags 0-dish pools as empty and 1-dish pools as repeating only when total plan slots > 1", () => {
    const pools = new Map<string, number>([
      ["t1", 8],
      ["t2", 1],
      ["t3", 0],
    ]);

    // 1-day plan: 1 Heavy Meal slot with 1 dish does NOT repeat
    const oneDay = buildPlanSlotPreviews(slots, pools, 1);
    expect(oneDay.map((row) => row.warning)).toEqual([null, null, "empty"]);

    // 7-day plan: 7 Heavy Meal slots with 1 dish repeats!
    const week = buildPlanSlotPreviews(slots, pools, 7);
    expect(week.map((row) => row.warning)).toEqual([null, "repeats", "empty"]);
  });

  it("flags single-day templates with duplicated 1-dish tag slots as repeating", () => {
    const repeatedDaySlots: TemplateSlotDTO[] = [
      { position: 0, tag: heavyTag },
      { position: 1, tag: heavyTag },
    ];
    const pools = new Map<string, number>([["t2", 1]]);
    const dayPreview = buildPlanSlotPreviews(repeatedDaySlots, pools, 1);
    expect(dayPreview.map((row) => row.warning)).toEqual(["repeats", "repeats"]);
  });
});

describe("deriveEmptySlotsBanner (docs/01 S10, docs/04 §9.3)", () => {
  function makePlan(
    slots: Array<{
      dishId: string | null;
      tag: { id: string; name: string } | null;
      tagName: string;
    }>,
  ): Pick<PlanDTO, "days"> {
    return {
      days: [
        {
          dayIndex: 0,
          date: "2026-12-01",
          slots: slots.map((s, idx) => ({
            id: `s-${idx}`,
            position: idx,
            tag: s.tag ? { ...s.tag, color: "leaf" as const } : null,
            tagName: s.tagName,
            dish: s.dishId ? { id: s.dishId, name: `Dish ${idx}`, imageUrl: null } : null,
          })),
        },
      ],
    };
  }

  it("returns null when all slots are filled", () => {
    const plan = makePlan([
      { dishId: "d1", tag: { id: "t1", name: "Light Meal" }, tagName: "Light Meal" },
    ]);
    expect(deriveEmptySlotsBanner(plan)).toBeNull();
  });

  it("formats single and multiple empty-tag reasons when pool sizes are zero", () => {
    const pools = new Map<string, number>([
      ["t1", 2],
      ["t2", 0],
      ["t3", 0],
    ]);

    const oneTagEmpty = makePlan([
      { dishId: "d1", tag: { id: "t1", name: "Light Meal" }, tagName: "Light Meal" },
      { dishId: null, tag: { id: "t2", name: "Shake" }, tagName: "Shake" },
      { dishId: null, tag: { id: "t2", name: "Shake" }, tagName: "Shake" },
    ]);
    expect(deriveEmptySlotsBanner(oneTagEmpty, pools)).toEqual({
      emptyCount: 2,
      missingPoolTagNames: ["Shake"],
      message: "2 meals are empty. No dishes have the tag Shake.",
    });

    const twoTagsEmpty = makePlan([
      { dishId: null, tag: { id: "t2", name: "Shake" }, tagName: "Shake" },
      { dishId: null, tag: { id: "t3", name: "Juice" }, tagName: "Juice" },
    ]);
    expect(deriveEmptySlotsBanner(twoTagsEmpty, pools)).toEqual({
      emptyCount: 2,
      missingPoolTagNames: ["Shake", "Juice"],
      message: "2 meals are empty. No dishes have the tags Shake and Juice.",
    });
  });

  it("omits the tag-pool reason when slots are empty from deletion or manual clear", () => {
    const pools = new Map<string, number>([["t1", 3]]);
    const plan = makePlan([
      { dishId: null, tag: { id: "t1", name: "Light Meal" }, tagName: "Light Meal" },
    ]);
    expect(deriveEmptySlotsBanner(plan, pools)).toEqual({
      emptyCount: 1,
      missingPoolTagNames: [],
      message: "1 meal is empty.",
    });
  });
});
