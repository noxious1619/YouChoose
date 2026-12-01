"use client";

import { AlertTriangle, ChevronRight, LayoutTemplate } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

export interface BlockingTemplateRef {
  id: string;
  name: string;
}

export interface TagInUseDialogProps {
  tagName: string | null;
  templates: readonly BlockingTemplateRef[];
  onClose: () => void;
}

/**
 * Conflict dialog shown when deleting a tag still referenced by one or more templates
 * (`409 TAG_IN_USE_BY_TEMPLATE`, docs/01 S15, docs/04 §9.4, AC-TAG-04).
 */
export function TagInUseDialog({ tagName, templates, onClose }: TagInUseDialogProps) {
  return (
    <Dialog
      open={Boolean(tagName)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={tagName ? `Can't delete ${tagName} yet` : "Can't delete tag yet"}
      description="Remove it from these templates first:"
      icon={
        <span className="inline-flex size-10 items-center justify-center rounded-lg border-2 border-sun-face bg-sun-tint text-sun-ink">
          <AlertTriangle aria-hidden="true" className="size-5" strokeWidth={2.25} />
        </span>
      }
      footer={
        <Button type="button" variant="secondary" size="md" onClick={onClose}>
          Got it
        </Button>
      }
    >
      <div className="space-y-2">
        {templates.map((template) => (
          <Link
            key={template.id}
            href={`/templates/${template.id}`}
            onClick={onClose}
            className="flex min-h-12 items-center justify-between gap-3 rounded-lg border-2 border-swan bg-polar px-3.5 py-2.5 text-body font-bold text-eel transition-colors duration-instant hover:border-disabled-depth hover:bg-snow focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <LayoutTemplate
                aria-hidden="true"
                className="size-4 shrink-0 text-sky-ink"
                strokeWidth={2.25}
              />
              <span className="truncate">{template.name}</span>
            </span>
            <ChevronRight
              aria-hidden="true"
              className="size-4 shrink-0 text-wolf"
              strokeWidth={2.25}
            />
          </Link>
        ))}
      </div>
    </Dialog>
  );
}
