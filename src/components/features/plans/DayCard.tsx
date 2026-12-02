"use client";

import { Plus } from "lucide-react";
import { SlotRow } from "@/components/features/plans/SlotRow";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LIMITS } from "@/lib/constants";
import { formatDayLabel } from "@/lib/domain/dates";
import type { PlanDayDTO, PlanSlotDTO } from "@/types/api";

export interface DayCardProps {
  day: PlanDayDTO;
  editMode: boolean;
  rerollingSlotId: string | null;
  variant: "row" | "card";
  onImageError?: (url: string | null) => void;
  onSwapSlot: (day: PlanDayDTO, slot: PlanSlotDTO) => void;
  onRerollSlot: (slotId: string) => void;
  onRemoveSlot: (slotId: string) => void;
  onAddMeal: (day: PlanDayDTO) => void;
}

/**
 * Single plan day block rendered as a horizontal row card on `>= lg` desktop or focused
 * single card below `lg` mobile/tablet (`docs/04` §5.6, §7.7).
 */
export function DayCard({
  day,
  editMode,
  rerollingSlotId,
  variant,
  onImageError,
  onSwapSlot,
  onRerollSlot,
  onRemoveSlot,
  onAddMeal,
}: DayCardProps) {
  const dateLabel = formatDayLabel(day.date);
  const dayLabel = `Day ${day.dayIndex + 1}`;
  const atDayCap = day.slots.length >= LIMITS.SLOTS_PER_PLAN_DAY_MAX;

  const slotList =
    day.slots.length === 0 ? (
      <p className="rounded-lg border-2 border-dashed border-swan bg-polar px-4 py-5 text-center text-small font-semibold text-wolf">
        No meals on this day yet.
      </p>
    ) : (
      <div
        className={
          variant === "row" ? "grid gap-3 md:grid-cols-2 xl:grid-cols-3" : "flex flex-col gap-3"
        }
      >
        {day.slots.map((slot) => (
          <SlotRow
            key={slot.id}
            slot={slot}
            editMode={editMode}
            isRerolling={rerollingSlotId === slot.id}
            onImageError={onImageError}
            onSwap={() => onSwapSlot(day, slot)}
            onReroll={() => onRerollSlot(slot.id)}
            onRemove={() => onRemoveSlot(slot.id)}
          />
        ))}
      </div>
    );

  const addMealControl = editMode ? (
    <div className="flex flex-wrap items-center gap-2.5">
      <Button
        variant="accent"
        size="sm"
        disabled={atDayCap}
        title={atDayCap ? `Maximum ${LIMITS.SLOTS_PER_PLAN_DAY_MAX} meals per day` : undefined}
        leftIcon={<Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />}
        onClick={() => onAddMeal(day)}
      >
        Add meal
      </Button>
      {atDayCap ? (
        <span className="text-caption text-wolf">
          Max {LIMITS.SLOTS_PER_PLAN_DAY_MAX} meals per day
        </span>
      ) : null}
    </div>
  ) : null;

  if (variant === "row") {
    return (
      <Card className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-5">
        <div className="shrink-0 lg:w-32">
          <h3 className="text-h3 font-extrabold text-eel">{dateLabel}</h3>
          <p className="text-caption text-wolf">{dayLabel}</p>
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          {slotList}
          {addMealControl}
        </div>
      </Card>
    );
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-baseline justify-between gap-2 border-b-2 border-polar pb-3">
        <h3 className="text-h3 font-extrabold text-eel">{dateLabel}</h3>
        <span className="text-caption text-wolf">{dayLabel}</span>
      </div>

      {slotList}
      {addMealControl}
    </Card>
  );
}
