import type { PlanDTO, TagRef, TemplateSlotDTO } from "@/types/api";

export type PlanSlotPreviewWarning = "empty" | "repeats" | null;

export interface PlanSlotPreview {
  position: number;
  tag: TagRef;
  poolSize: number;
  warning: PlanSlotPreviewWarning;
}

export interface EmptySlotsBannerInfo {
  emptyCount: number;
  missingPoolTagNames: string[];
  message: string;
}

/**
 * Computes per-slot recipe pool counts and 0/1-dish warnings for `/plans/new` (`S9`, `docs/01`).
 */
export function buildPlanSlotPreviews(
  slots: readonly TemplateSlotDTO[],
  poolCountsByTagId: ReadonlyMap<string, number>,
  numDays: number,
): PlanSlotPreview[] {
  const tagCountsInTemplate = new Map<string, number>();
  for (const slot of slots) {
    tagCountsInTemplate.set(slot.tag.id, (tagCountsInTemplate.get(slot.tag.id) ?? 0) + 1);
  }

  return [...slots]
    .sort((a, b) => a.position - b.position)
    .map((slot) => {
      const poolSize = poolCountsByTagId.get(slot.tag.id) ?? 0;
      const totalSlotsForTag = (tagCountsInTemplate.get(slot.tag.id) ?? 1) * numDays;

      let warning: PlanSlotPreviewWarning = null;
      if (poolSize === 0) {
        warning = "empty";
      } else if (poolSize === 1 && totalSlotsForTag > 1) {
        warning = "repeats";
      }

      return {
        position: slot.position,
        tag: slot.tag,
        poolSize,
        warning,
      };
    });
}

function formatTagNameList(names: readonly string[]): string {
  if (names.length === 1) {
    return `No dishes have the tag ${names[0]}.`;
  }
  if (names.length === 2) {
    return `No dishes have the tags ${names[0]} and ${names[1]}.`;
  }
  const head = names.slice(0, -1).join(", ");
  const tail = names[names.length - 1];
  return `No dishes have the tags ${head}, and ${tail}.`;
}

/**
 * Derives the live empty-slots banner message from current slots (docs/01 S10, docs/04 §9.3).
 */
export function deriveEmptySlotsBanner(
  plan: Pick<PlanDTO, "days">,
  poolCountsByTagId?: ReadonlyMap<string, number>,
): EmptySlotsBannerInfo | null {
  let emptyCount = 0;
  const seenMissingTagIds = new Set<string>();
  const missingPoolTagNames: string[] = [];

  for (const day of plan.days) {
    for (const slot of day.slots) {
      if (slot.dish !== null) continue;
      emptyCount += 1;

      if (
        slot.tag !== null &&
        poolCountsByTagId &&
        (poolCountsByTagId.get(slot.tag.id) ?? 0) === 0
      ) {
        if (!seenMissingTagIds.has(slot.tag.id)) {
          seenMissingTagIds.add(slot.tag.id);
          missingPoolTagNames.push(slot.tag.name);
        }
      }
    }
  }

  if (emptyCount === 0) {
    return null;
  }

  const head = emptyCount === 1 ? "1 meal is empty." : `${emptyCount} meals are empty.`;
  const reason = missingPoolTagNames.length > 0 ? ` ${formatTagNameList(missingPoolTagNames)}` : "";

  return {
    emptyCount,
    missingPoolTagNames,
    message: `${head}${reason}`,
  };
}
