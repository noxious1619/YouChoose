"use client";

import { AlertTriangle } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import type { DishDTO } from "@/types/api";

export interface DeleteDishDialogProps {
  dish: DishDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDeleting?: boolean;
  onConfirm: () => void;
}

/**
 * Destructive dish confirmation dialog warning when planned meal slots will become empty
 * (`AC-DISH-06`, NN-12, docs/01 S6, docs/04 §9).
 */
export function DeleteDishDialog({
  dish,
  open,
  onOpenChange,
  isDeleting = false,
  onConfirm,
}: DeleteDishDialogProps) {
  if (!dish) {
    return null;
  }

  const slotCount = dish.usage.plannedSlotCount;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete ${dish.name}?`}
      description="This permanently removes this recipe and its photo from your library."
      icon={
        <div className="flex size-11 items-center justify-center rounded-xl border-2 border-tomato-face bg-tomato-tint text-tomato-ink">
          <AlertTriangle aria-hidden="true" className="size-5" strokeWidth={2.25} />
        </div>
      }
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={isDeleting}>
            Keep dish
          </Button>
          <Button variant="danger" loading={isDeleting} onClick={onConfirm}>
            Delete dish
          </Button>
        </>
      }
    >
      {slotCount > 0 ? (
        <Banner tone="warning">
          It&apos;s used in {slotCount} planned {slotCount === 1 ? "meal" : "meals"}. Those meals
          will become empty.
        </Banner>
      ) : null}
    </Dialog>
  );
}
