"use client";

import { useEffect, useRef } from "react";
import { formatDayLabel } from "@/lib/domain/dates";
import { cn } from "@/lib/utils/cn";
import type { PlanDayDTO } from "@/types/api";

const WEEKDAY_INITIALS = ["S", "M", "T", "W", "T", "F", "S"] as const;

function getChipDateParts(dateString: string): { letter: string; dayNumber: string } {
  const [yStr, mStr, dStr] = dateString.split("-");
  const utc = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)));
  const letter = WEEKDAY_INITIALS[utc.getUTCDay()] ?? "";
  return { letter, dayNumber: String(Number(dStr)) };
}

export interface DateStripProps {
  days: readonly PlanDayDTO[];
  selectedDayIndex: number;
  onSelectDay: (dayIndex: number) => void;
}

/**
 * Horizontally scrollable date selector strip for Week/Month plans below `lg` (docs/04 §5.6, §7.7).
 */
export function DateStrip({ days, selectedDayIndex, onSelectDay }: DateStripProps) {
  const buttonRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map());

  useEffect(() => {
    const activeButton = buttonRefs.current.get(selectedDayIndex);
    activeButton?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [selectedDayIndex]);

  return (
    <div
      role="tablist"
      aria-label="Plan days"
      className="flex w-full min-w-0 max-w-full items-center gap-2 overflow-x-auto pb-1.5"
    >
      {days.map((day) => {
        const selected = day.dayIndex === selectedDayIndex;
        const { letter, dayNumber } = getChipDateParts(day.date);

        return (
          <button
            key={day.dayIndex}
            ref={(el) => {
              if (el) buttonRefs.current.set(day.dayIndex, el);
              else buttonRefs.current.delete(day.dayIndex);
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-label={`${formatDayLabel(day.date)}, Day ${day.dayIndex + 1}`}
            onClick={() => onSelectDay(day.dayIndex)}
            className={cn(
              "mb-[3px] flex min-h-14 min-w-14 shrink-0 flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 transition-[transform,box-shadow,background-color,border-color] duration-instant ease-press focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 active:translate-y-[2px] active:shadow-none",
              selected
                ? "border-leaf-depth bg-leaf-face text-leaf-on shadow-depth-leaf-sm"
                : "border-swan bg-snow text-eel shadow-depth-secondary-sm hover:border-disabled-depth",
            )}
          >
            <span className="text-caption leading-none">{letter}</span>
            <span className="mt-1 text-body font-extrabold tabular-nums leading-none">
              {dayNumber}
            </span>
          </button>
        );
      })}
    </div>
  );
}
