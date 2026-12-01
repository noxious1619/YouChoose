"use client";

import { AlertOctagon, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";

export interface DeleteAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmDelete: () => Promise<void>;
  isDeleting: boolean;
}

/**
 * Confirmation modal requiring typed `DELETE` before calling `DELETE /api/v1/me`
 * (docs/01 S16, docs/04 §9.4).
 */
export function DeleteAccountDialog({
  open,
  onOpenChange,
  onConfirmDelete,
  isDeleting,
}: DeleteAccountDialogProps) {
  const [confirmText, setConfirmText] = useState("");
  const canConfirm = confirmText === "DELETE";

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      setConfirmText("");
    }
    onOpenChange(nextOpen);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleClose}
      title="Delete your account?"
      description="This permanently removes your dishes, plans, photos and templates. Type DELETE to confirm."
      icon={
        <span className="inline-flex size-10 items-center justify-center rounded-lg border-2 border-tomato-face bg-tomato-tint text-tomato-ink">
          <AlertOctagon aria-hidden="true" className="size-5" strokeWidth={2.25} />
        </span>
      }
      footer={
        <>
          <Button
            type="button"
            variant="danger"
            size="md"
            disabled={!canConfirm}
            loading={isDeleting}
            leftIcon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
            onClick={() => {
              if (canConfirm) {
                void onConfirmDelete();
              }
            }}
          >
            Delete my account
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={isDeleting}
            onClick={() => handleClose(false)}
          >
            Cancel
          </Button>
        </>
      }
    >
      <Input
        aria-label="Type DELETE to confirm"
        placeholder="DELETE"
        autoComplete="off"
        value={confirmText}
        onChange={(event) => setConfirmText(event.target.value)}
      />
    </Dialog>
  );
}
