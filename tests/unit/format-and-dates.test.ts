import { describe, expect, it } from "vitest";

import {
  addDays,
  autoName,
  endDate,
  formatDateRangeLabel,
  formatDayLabel,
  formatLocalCalendarDate,
  formatShortDate,
  isValidCalendarDate,
} from "@/lib/domain/dates";
import {
  formatGroceryCopyList,
  formatIngredientQuantity,
  formatPlanDownloadText,
  formatQuantity,
  slugifyPlanFilename,
} from "@/lib/domain/format";
import { getDishPlaceholderHue, PLACEHOLDER_HUES } from "@/lib/domain/placeholder";
import type { GroceryItemDTO, PlanDTO } from "@/types/api";

describe("formatQuantity (docs/03 §3.3)", () => {
  it("matches all spec milli table vectors in en-US", () => {
    expect(formatQuantity(500, "en-US")).toBe("0.5");
    expect(formatQuantity(1_500_000, "en-US")).toBe("1,500");
    expect(formatQuantity(2345, "en-US")).toBe("2.35");
    expect(formatQuantity(1004, "en-US")).toBe("1");
    expect(formatQuantity(12_500, "en-US")).toBe("12.5");
  });

  it("handles zero and tiny quantities cleanly", () => {
    expect(formatQuantity(0, "en-US")).toBe("0");
    expect(formatQuantity(5, "en-US")).toBe("0.01");
    expect(formatQuantity(4, "en-US")).toBe("0");
  });
});

describe("formatIngredientQuantity", () => {
  it("formats scalar units and renders pinch without numbers", () => {
    expect(formatIngredientQuantity(1, "pinch")).toBe("a pinch");
    expect(formatIngredientQuantity(null, "pinch")).toBe("a pinch");
    expect(formatIngredientQuantity(0.5, "g")).toBe("0.5 g");
    expect(formatIngredientQuantity(1250, "ml")).toBe("1,250 ml");
    expect(formatIngredientQuantity(3, "pcs")).toBe("3 pcs");
  });
});

describe("dates & autoName (docs/03 §3.5, §8)", () => {
  it("validates pure calendar YYYY-MM-DD strings without local timezone drift", () => {
    expect(isValidCalendarDate("2026-12-01")).toBe(true);
    expect(isValidCalendarDate("2024-02-29")).toBe(true);
    expect(isValidCalendarDate("2025-02-29")).toBe(false);
    expect(isValidCalendarDate("2026-02-30")).toBe(false);
    expect(isValidCalendarDate("2026-13-01")).toBe(false);
    expect(isValidCalendarDate("2026-1-1")).toBe(false);
  });

  it("computes addDays and endDate across month and leap-year boundaries", () => {
    expect(addDays("2026-12-01", 6)).toBe("2026-12-07");
    expect(addDays("2026-12-30", 2)).toBe("2027-01-01");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2025-02-28", 1)).toBe("2025-03-01");
    expect(endDate("2026-12-01", 1)).toBe("2026-12-01");
    expect(endDate("2026-12-01", 7)).toBe("2026-12-07");
    expect(endDate("2026-12-01", 30)).toBe("2026-12-30");
  });

  it("formats short dates, weekday labels, and autoName cleanly", () => {
    expect(formatShortDate("2026-12-01")).toBe("1 Dec");
    expect(formatShortDate("2026-01-09")).toBe("9 Jan");
    expect(formatDayLabel("2026-12-01")).toBe("Tue 1 Dec");

    expect(autoName("day", "2026-12-01")).toBe("Meals for 1 Dec");
    expect(autoName("week", "2026-12-01")).toBe("Week of 1 Dec");
    expect(autoName("month", "2026-12-01")).toBe("30 days from 1 Dec");
    expect(autoName("month", "2026-09-30").length).toBeLessThanOrEqual(60);
  });

  it("formats local calendar dates and human date ranges cleanly", () => {
    const sample = new Date(2026, 11, 2, 23, 55, 0);
    expect(formatLocalCalendarDate(sample)).toBe("2026-12-02");
    expect(formatDateRangeLabel("2026-12-01", "2026-12-01")).toBe("1 Dec");
    expect(formatDateRangeLabel("2026-12-01", "2026-12-07")).toBe("1 Dec – 7 Dec");
  });
});

describe("formatGroceryCopyList (docs/03 §7.4)", () => {
  const sampleItems: GroceryItemDTO[] = [
    {
      key: "olive oil|ml",
      name: "Olive oil",
      unit: "ml",
      baseQuantity: 10,
      quantity: 30,
      checked: false,
    },
    { key: "paneer|g", name: "Paneer", unit: "g", baseQuantity: 200, quantity: 600, checked: true },
    {
      key: "salt|pinch",
      name: "Salt",
      unit: "pinch",
      baseQuantity: null,
      quantity: null,
      checked: false,
    },
    { key: "rice|g", name: "Rice", unit: "g", baseQuantity: 625, quantity: 1250, checked: false },
  ];

  it("formats unchecked items in list order with singular/plural person header", () => {
    const out = formatGroceryCopyList("Week of 1 Dec", 3, sampleItems);
    expect(out).toBe(
      [
        "Week of 1 Dec — groceries for 3 people",
        "",
        "Olive oil — 30 ml",
        "Salt (pinch)",
        "Rice — 1,250 g",
      ].join("\n"),
    );

    const single = formatGroceryCopyList("Meals for 1 Dec", 1, [sampleItems[0]!]);
    expect(single).toBe("Meals for 1 Dec — groceries for 1 person\n\nOlive oil — 30 ml");
  });

  it("returns null when all items are checked off or list is empty", () => {
    expect(
      formatGroceryCopyList(
        "Week",
        2,
        sampleItems.map((i) => ({ ...i, checked: true })),
      ),
    ).toBeNull();
    expect(formatGroceryCopyList("Week", 2, [])).toBeNull();
  });
});

describe("formatPlanDownloadText & slugifyPlanFilename (DEC-001)", () => {
  const plan: PlanDTO = {
    id: "p1",
    name: "Week of 1 Dec!",
    timeframe: "week",
    startDate: "2026-12-01",
    endDate: "2026-12-07",
    numDays: 2,
    peopleCount: 2,
    templateId: "t1",
    seed: 123,
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    days: [
      {
        dayIndex: 0,
        date: "2026-12-01",
        slots: [
          {
            id: "s1",
            position: 0,
            tag: { id: "tag1", name: "Light Meal", color: "leaf" },
            tagName: "Light Meal",
            dish: { id: "d1", name: "Veg poha", imageUrl: null },
          },
          {
            id: "s2",
            position: 1,
            tag: null,
            tagName: "Deleted Tag",
            dish: null,
          },
        ],
      },
    ],
  };

  it("slugifies plan titles for safe .txt download filenames", () => {
    expect(slugifyPlanFilename("Week of 1 Dec!")).toBe("week-of-1-dec");
    expect(slugifyPlanFilename("   ***   ")).toBe("meal-plan");
  });

  it("renders a readable plain-text summary of the plan days and slots", () => {
    const text = formatPlanDownloadText(plan);
    expect(text).toContain("Week of 1 Dec!");
    expect(text).toContain("2 people");
    expect(text).toContain("Tue 1 Dec");
    expect(text).toContain("Light Meal: Veg poha");
    expect(text).toContain("Deleted Tag: (empty)");
  });
});

describe("getDishPlaceholderHue (docs/04 §5.9)", () => {
  it("deterministically maps dish IDs to the 6 approved placeholder hues", () => {
    const a = getDishPlaceholderHue("00000000-0000-4000-8000-000000000001");
    const b = getDishPlaceholderHue("00000000-0000-4000-8000-000000000001");
    expect(a).toBe(b);
    expect(PLACEHOLDER_HUES).toContain(a);
    // "a" charCode 97 -> 97 % 6 = 1 -> "sky"
    expect(getDishPlaceholderHue("a")).toBe("sky");
    // empty string sum 0 -> 0 % 6 = 0 -> "leaf"
    expect(getDishPlaceholderHue("")).toBe("leaf");
  });
});
