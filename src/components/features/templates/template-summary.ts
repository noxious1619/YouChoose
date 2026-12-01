import type { TagRef } from "@/types/api";

/**
 * Builds the grouped meal summary line (docs/04 §7.9, docs/01 S14):
 * e.g. `4 meals a day: 2 Heavy Meal, 1 Light Meal, 1 Light Snack`.
 */
export function formatTemplateSlotSummary(tags: readonly Pick<TagRef, "id" | "name">[]): string {
  const count = tags.length;
  if (count === 0) {
    return "No meals selected yet";
  }

  const orderedGroups = new Map<string, { name: string; count: number }>();
  for (const tag of tags) {
    const existing = orderedGroups.get(tag.id);
    if (existing) {
      existing.count += 1;
    } else {
      orderedGroups.set(tag.id, { name: tag.name, count: 1 });
    }
  }

  const breakdown = Array.from(orderedGroups.values())
    .map((entry) => `${entry.count} ${entry.name}`)
    .join(", ");

  const mealWord = count === 1 ? "meal" : "meals";
  return `${count} ${mealWord} a day: ${breakdown}`;
}
