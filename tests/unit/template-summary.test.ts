import { describe, expect, it } from "vitest";
import { formatTemplateSlotSummary } from "@/components/features/templates/template-summary";
import { SYSTEM_TAG_IDS } from "@/lib/constants";

describe("formatTemplateSlotSummary (docs/04 §7.9, docs/01 S14)", () => {
  it("groups tag counts in first-seen slot order", () => {
    const summary = formatTemplateSlotSummary([
      { id: SYSTEM_TAG_IDS.LIGHT_MEAL, name: "Light Meal" },
      { id: SYSTEM_TAG_IDS.HEAVY_MEAL, name: "Heavy Meal" },
      { id: SYSTEM_TAG_IDS.LIGHT_SNACK, name: "Light Snack" },
      { id: SYSTEM_TAG_IDS.HEAVY_MEAL, name: "Heavy Meal" },
    ]);

    expect(summary).toBe("4 meals a day: 1 Light Meal, 2 Heavy Meal, 1 Light Snack");
  });

  it("handles singular meal and empty state cleanly", () => {
    expect(formatTemplateSlotSummary([{ id: SYSTEM_TAG_IDS.SHAKE, name: "Shake" }])).toBe(
      "1 meal a day: 1 Shake",
    );

    expect(formatTemplateSlotSummary([])).toBe("No meals selected yet");
  });
});
