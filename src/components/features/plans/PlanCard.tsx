"use client";

import { Calendar, MoreHorizontal, Pencil, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { PlanTimeframePill } from "@/components/features/plans/PlanTimeframePill";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/Menu";
import { formatDateRangeLabel } from "@/lib/domain/dates";
import type { PlanSummaryDTO } from "@/types/api";

export interface PlanCardProps {
  plan: PlanSummaryDTO;
  onOpen: (plan: PlanSummaryDTO) => void;
  onRename: (plan: PlanSummaryDTO) => void;
  onDelete: (plan: PlanSummaryDTO) => void;
}

/**
 * Pressable meal plan summary card matching docs/01 S8, docs/04 §5.7, and docs/07 #5/#6 fixes.
 */
export function PlanCard({ plan, onOpen, onRename, onDelete }: PlanCardProps) {
  const dateRange = formatDateRangeLabel(plan.startDate, plan.endDate);
  const peopleLabel = `${plan.peopleCount} ${plan.peopleCount === 1 ? "person" : "people"}`;
  const countsLabel =
    plan.emptySlots > 0
      ? `${plan.filledSlots} planned · ${plan.emptySlots} empty`
      : `${plan.filledSlots} planned`;

  return (
    <Card variant="pressable" padding="none" className="flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2 p-4 pb-3">
        <Link
          href={`/plans/${plan.id}`}
          className="min-w-0 flex-1 space-y-2 rounded-md focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
        >
          <div className="flex flex-wrap items-center gap-2">
            <PlanTimeframePill timeframe={plan.timeframe} />
          </div>

          <h2 className="line-clamp-2 text-h3 font-extrabold text-eel break-words">{plan.name}</h2>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small font-semibold text-wolf">
            <span className="inline-flex items-center gap-1.5">
              <Calendar aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.25} />
              <span>{dateRange}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.25} />
              <span>{peopleLabel}</span>
            </span>
          </div>
        </Link>

        <Menu
          trigger={
            <IconButton label={`Actions for ${plan.name}`} variant="ghost" shape="circle">
              <MoreHorizontal aria-hidden="true" className="size-5 text-wolf" strokeWidth={2.25} />
            </IconButton>
          }
        >
          <MenuItem onSelect={() => onOpen(plan)}>Open</MenuItem>
          <MenuItem
            icon={<Pencil aria-hidden="true" className="size-4" strokeWidth={2.25} />}
            onSelect={() => onRename(plan)}
          >
            Rename
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            destructive
            icon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
            onSelect={() => onDelete(plan)}
          >
            Delete
          </MenuItem>
        </Menu>
      </div>

      <Link
        href={`/plans/${plan.id}`}
        className="flex items-center justify-between border-t-2 border-polar px-4 py-2.5 text-small font-bold text-wolf hover:text-eel focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
      >
        <span>{countsLabel}</span>
        {plan.emptySlots > 0 ? (
          <span className="text-caption font-extrabold text-sun-ink">Needs dishes</span>
        ) : (
          <span className="text-caption font-extrabold text-sky-ink">Open</span>
        )}
      </Link>
    </Card>
  );
}
