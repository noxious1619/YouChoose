"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import type { TemplateDTO } from "@/types/api";

export interface DeleteTemplateDialogProps {
  template: TemplateDTO | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (template: TemplateDTO) => Promise<void>;
  isDeleting: boolean;
}

/**
 * Confirmation modal before deleting a meal template (docs/04 §9.4, AC-TPL-04).
 */
export function DeleteTemplateDialog({
  template,
  onOpenChange,
  onConfirm,
  isDeleting,
}: DeleteTemplateDialogProps) {
  if (!template) return null;

  return (
    <Dialog
      open={Boolean(template)}
      onOpenChange={onOpenChange}
      title={`Delete ${template.name}?`}
      description="Plans you've already made won't change."
      footer={
        <>
          <Button
            type="button"
            variant="danger"
            size="md"
            loading={isDeleting}
            leftIcon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
            onClick={() => {
              void onConfirm(template);
            }}
          >
            Delete template
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={isDeleting}
            onClick={() => onOpenChange(false)}
          >
            Keep template
          </Button>
        </>
      }
    />
  );
}
