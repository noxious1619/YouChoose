"use client";

import { Plus } from "lucide-react";
import { HUE_STYLES } from "@/components/ui/hue-styles";
import { Sheet } from "@/components/ui/Sheet";
import { Spinner } from "@/components/ui/Spinner";
import { TagChip } from "@/components/ui/TagChip";
import { formatDayLabel } from "@/lib/domain/dates";
import { cn } from "@/lib/utils/cn";
import type { PlanDayDTO, TagDTO } from "@/types/api";

export interface AddMealDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  day: PlanDayDTO | null;
  tags: readonly TagDTO[];
  isSubmitting?: boolean;
  onSelectTag: (tagId: string) => void;
}

/**
 * Tag picker sheet/dialog for appending an auto-filled meal slot to one day (`AC-EDIT-03`).
 */
export function AddMealDialog({
  open,
  onOpenChange,
  day,
  tags,
  isSubmitting = false,
  onSelectTag,
}: AddMealDialogProps) {
  const subtitle = day
    ? `Pick a tag for ${formatDayLabel(day.date)} · Day ${day.dayIndex + 1}`
    : undefined;

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Add meal" subtitle={subtitle}>
      {isSubmitting ? (
        <div className="flex items-center justify-center gap-2.5 py-8 text-body font-bold text-wolf">
          <Spinner size="sm" label="Adding meal" />
          <span>Picking a dish…</span>
        </div>
      ) : (
        <ul className="space-y-2">
          {tags.map((tag) => {
            const hue = HUE_STYLES[tag.color];
            return (
              <li key={tag.id}>
                <button
                  type="button"
                  onClick={() => onSelectTag(tag.id)}
                  className={cn(
                    "flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border-2 border-swan bg-snow px-3.5 py-2.5 text-left transition-colors duration-instant hover:border-line-strong hover:bg-polar/60 focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2",
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={cn("size-3 shrink-0 rounded-full", hue.faceBg)}
                    />
                    <TagChip color={tag.color}>{tag.name}</TagChip>
                  </div>
                  <span className="inline-flex items-center gap-1 text-small font-extrabold text-sky-ink">
                    <Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />
                    <span>Add</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
