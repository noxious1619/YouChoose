"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { cn } from "@/lib/utils/cn";

export interface ReshuffleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasEmptySlots: boolean;
  isSubmitting?: boolean;
  onConfirm: (scope: "all" | "empty") => void;
}

/**
 * Reshuffle options modal (`Replace all dishes` vs `Fill empty slots only`, docs/04 §9.4).
 */
export function ReshuffleDialog({
  open,
  onOpenChange,
  hasEmptySlots,
  isSubmitting = false,
  onConfirm,
}: ReshuffleDialogProps) {
  const [scope, setScope] = useState<"all" | "empty">(hasEmptySlots ? "empty" : "all");

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Reshuffle dishes"
      description="Choose which meals should receive fresh suggestions."
      footer={
        <>
          <Button variant="secondary" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" loading={isSubmitting} onClick={() => onConfirm(scope)}>
            Reshuffle
          </Button>
        </>
      }
    >
      <div role="radiogroup" aria-label="Reshuffle scope" className="space-y-3">
        <button
          type="button"
          role="radio"
          aria-checked={scope === "all"}
          disabled={isSubmitting}
          onClick={() => setScope("all")}
          className={cn(
            "w-full rounded-xl border-2 p-3.5 text-left transition-colors duration-instant focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2",
            scope === "all" ? "border-leaf-depth bg-leaf-tint/50" : "border-swan bg-polar/60",
          )}
        >
          <p className="text-body font-extrabold text-eel">Replace all dishes</p>
          <p className="mt-0.5 text-small text-wolf">Meals you changed by hand will be replaced.</p>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={scope === "empty"}
          disabled={isSubmitting}
          onClick={() => setScope("empty")}
          className={cn(
            "w-full rounded-xl border-2 p-3.5 text-left transition-colors duration-instant focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2",
            scope === "empty" ? "border-leaf-depth bg-leaf-tint/50" : "border-swan bg-polar/60",
          )}
        >
          <p className="text-body font-extrabold text-eel">Fill empty slots only</p>
          <p className="mt-0.5 text-small text-wolf">Keeps your existing planned meals intact.</p>
        </button>
      </div>
    </Dialog>
  );
}
