"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import type { TagDTO } from "@/types/api";

export interface DeleteTagDialogProps {
  tag: TagDTO | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (tag: TagDTO) => Promise<void>;
  isDeleting: boolean;
}

/**
 * Confirmation dialog before deleting a custom tag (docs/04 §9.4).
 */
export function DeleteTagDialog({
  tag,
  onOpenChange,
  onConfirm,
  isDeleting,
}: DeleteTagDialogProps) {
  if (!tag) return null;

  const dishCount = tag.dishCount ?? 0;
  const description =
    dishCount > 0
      ? `It'll be removed from ${dishCount} ${dishCount === 1 ? "dish" : "dishes"}.`
      : "It isn't attached to any dishes.";

  return (
    <Dialog
      open={Boolean(tag)}
      onOpenChange={onOpenChange}
      title={`Delete ${tag.name}?`}
      description={description}
      footer={
        <>
          <Button
            type="button"
            variant="danger"
            size="md"
            loading={isDeleting}
            leftIcon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
            onClick={() => {
              void onConfirm(tag);
            }}
          >
            Delete tag
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={isDeleting}
            onClick={() => onOpenChange(false)}
          >
            Keep tag
          </Button>
        </>
      }
    />
  );
}
