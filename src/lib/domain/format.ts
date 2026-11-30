import type { IngredientUnit } from "@/lib/constants";
import { formatDayLabel } from "@/lib/domain/dates";
import type { GroceryItemDTO, PlanDTO } from "@/types/api";

/**
 * Formats an integer thousandths quantity (`milli = round(q * 1000)`) rounded half-up
 * to at most 2 decimals without floating-point rounding drift (docs/03 §3.3).
 */
export function formatQuantity(milli: number, locale = "en-US"): string {
  const hundredths = Math.floor(milli / 10 + 0.5);
  const value = hundredths / 100;
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(value);
}

/**
 * Formats an ingredient's scaled quantity with its unit (or "a pinch" per NN-06 / S6).
 */
export function formatIngredientQuantity(
  quantity: number | null,
  unit: IngredientUnit,
  locale = "en-US",
): string {
  if (unit === "pinch") {
    return "a pinch";
  }
  const milli = Math.round((quantity ?? 0) * 1000);
  return `${formatQuantity(milli, locale)} ${unit}`;
}

/**
 * Formats unchecked grocery items as plain text for clipboard copy (docs/03 §7.4).
 * Returns `null` when every item is checked off (or no items exist).
 */
export function formatGroceryCopyList(
  planName: string,
  peopleCount: number,
  items: readonly GroceryItemDTO[],
  locale = "en-US",
): string | null {
  const unchecked = items.filter((item) => !item.checked);
  if (unchecked.length === 0) {
    return null;
  }

  const personWord = peopleCount === 1 ? "person" : "people";
  const lines = [`${planName} — groceries for ${peopleCount} ${personWord}`, ""];

  for (const item of unchecked) {
    if (item.unit === "pinch") {
      lines.push(`${item.name} (pinch)`);
    } else {
      const milli = Math.round((item.quantity ?? 0) * 1000);
      lines.push(`${item.name} — ${formatQuantity(milli, locale)} ${item.unit}`);
    }
  }

  return lines.join("\n");
}

/**
 * Converts a plan name into a safe lowercase filename stem (DEC-001).
 */
export function slugifyPlanFilename(planName: string): string {
  const slug = planName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug.length > 0 ? slug : "meal-plan";
}

/**
 * Formats an open PlanDTO as plain text for single-plan `.txt` download (DEC-001).
 */
export function formatPlanDownloadText(plan: PlanDTO): string {
  const personWord = plan.peopleCount === 1 ? "person" : "people";
  const lines: string[] = [
    plan.name,
    `${plan.startDate} to ${plan.endDate} · ${plan.peopleCount} ${personWord}`,
    "",
  ];

  for (const day of plan.days) {
    lines.push(formatDayLabel(day.date));
    if (day.slots.length === 0) {
      lines.push("  - (no meal slots)");
    } else {
      for (const slot of day.slots) {
        const dishLabel = slot.dish ? slot.dish.name : "(empty)";
        lines.push(`  - ${slot.tagName}: ${dishLabel}`);
      }
    }
    lines.push("");
  }

  return lines.join("\n").trimEnd() + "\n";
}
