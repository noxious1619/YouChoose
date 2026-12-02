"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

export interface DeletePlanDialogProps {
  planName: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDeleting?: boolean;
  onConfirm: () => void;
}

/**
 * Destructive plan delete confirmation dialog (`docs/04` §9.4).
 */
export function DeletePlanDialog({
  planName,
  open,
  onOpenChange,
  isDeleting = false,
  onConfirm,
}: DeletePlanDialogProps) {
  if (!planName) {
    return null;
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete ${planName}?`}
      description="This removes the plan and its grocery list."
      icon={
        <div className="flex size-11 items-center justify-center rounded-xl border-2 border-tomato-face bg-tomato-tint text-tomato-ink">
          <AlertTriangle aria-hidden="true" className="size-5" strokeWidth={2.25} />
        </div>
      }
      footer={
        <>
          <Button variant="secondary" disabled={isDeleting} onClick={() => onOpenChange(false)}>
            Keep plan
          </Button>
          <Button variant="danger" loading={isDeleting} onClick={onConfirm}>
            Delete plan
          </Button>
        </>
      }
    />
  );
}
