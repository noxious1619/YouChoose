"use client";

import { LayoutTemplate, MoreHorizontal, Pencil, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { DeleteTemplateDialog } from "@/components/features/templates/DeleteTemplateDialog";
import { formatTemplateSlotSummary } from "@/components/features/templates/template-summary";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/Menu";
import { Skeleton } from "@/components/ui/Skeleton";
import { TagChip } from "@/components/ui/TagChip";
import { toast } from "@/components/ui/Toaster";
import {
  useDeleteTemplateMutation,
  useTemplatesQuery,
  useUpdateTemplateMutation,
} from "@/hooks/useTemplates";
import { ApiClientError } from "@/lib/api/fetcher";
import { LIMITS } from "@/lib/constants";
import type { TemplateDTO } from "@/types/api";

/**
 * Templates list screen (`S13`, docs/01 §6, docs/04 §7.9, docs/07 #22).
 */
export function TemplatesView({ initialTemplates }: { initialTemplates: TemplateDTO[] }) {
  const router = useRouter();
  const {
    data: templates = initialTemplates,
    isLoading,
    isError,
    refetch,
  } = useTemplatesQuery(initialTemplates);
  const updateTemplate = useUpdateTemplateMutation();
  const deleteTemplate = useDeleteTemplateMutation();

  const [deletingTemplate, setDeletingTemplate] = useState<TemplateDTO | null>(null);
  const atLimit = templates.length >= LIMITS.TEMPLATES_PER_USER_MAX;

  async function handleMakeDefault(template: TemplateDTO) {
    try {
      await updateTemplate.mutateAsync({
        id: template.id,
        name: template.name,
        isDefault: true,
        tagIds: template.slots.map((slot) => slot.tag.id),
      });
      toast.success("Default template updated");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Couldn't update default template.",
      );
    }
  }

  async function handleConfirmDelete(template: TemplateDTO) {
    try {
      await deleteTemplate.mutateAsync(template.id);
      setDeletingTemplate(null);
      toast.success("Template deleted");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Couldn't delete template. Try again.",
      );
    }
  }

  if (isLoading && templates.length === 0) {
    return (
      <div className="mx-auto max-w-[720px] space-y-5">
        <PageHeader title="Templates" />
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  if (isError && templates.length === 0) {
    return (
      <div className="mx-auto max-w-[720px] space-y-5">
        <PageHeader title="Templates" />
        <Banner
          tone="error"
          action={
            <Button type="button" variant="secondary" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Couldn&apos;t load this. Check your connection and try again.
        </Banner>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[720px] space-y-6">
      <PageHeader
        title="Templates"
        subtitle="Daily meal slot blueprints used when generating plans."
        countBadge={templates.length}
        actions={
          atLimit ? (
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled
              leftIcon={<Plus aria-hidden="true" className="size-5" strokeWidth={2.5} />}
            >
              New template
            </Button>
          ) : (
            <Link href="/templates/new">
              <Button
                type="button"
                variant="primary"
                size="md"
                leftIcon={<Plus aria-hidden="true" className="size-5" strokeWidth={2.5} />}
              >
                New template
              </Button>
            </Link>
          )
        }
      />

      {atLimit ? (
        <Banner tone="warning">
          You&apos;ve reached the limit of {LIMITS.TEMPLATES_PER_USER_MAX} templates. Delete one to
          add another.
        </Banner>
      ) : null}

      {templates.length === 0 ? (
        <Card>
          <EmptyState
            hue="sky"
            icon={<LayoutTemplate aria-hidden="true" className="size-10" strokeWidth={2.25} />}
            title="Create a daily template"
            body="Say how many meals you eat each day and which tag each one uses."
            action={
              <Link href="/templates/new" className="w-full">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  leftIcon={<Plus aria-hidden="true" className="size-5" strokeWidth={2.5} />}
                >
                  New template
                </Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {templates.map((template) => {
            const summaryText = formatTemplateSlotSummary(template.slots.map((slot) => slot.tag));
            return (
              <Card key={template.id} padding="lg" className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-h3 font-extrabold text-eel">{template.name}</h2>
                      {template.isDefault ? <TagChip color="leaf">Default</TagChip> : null}
                    </div>
                    <p className="text-small text-wolf">{summaryText}</p>
                  </div>

                  <Menu
                    trigger={
                      <IconButton
                        label={`Actions for ${template.name}`}
                        variant="secondary"
                        shape="circle"
                      >
                        <MoreHorizontal aria-hidden="true" className="size-5" strokeWidth={2.25} />
                      </IconButton>
                    }
                  >
                    <MenuItem
                      icon={<Pencil aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                      onSelect={() => router.push(`/templates/${template.id}`)}
                    >
                      Edit
                    </MenuItem>
                    {!template.isDefault ? (
                      <MenuItem
                        icon={<Star aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                        onSelect={() => {
                          void handleMakeDefault(template);
                        }}
                      >
                        Make default
                      </MenuItem>
                    ) : null}
                    <MenuSeparator />
                    <MenuItem
                      destructive
                      icon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                      onSelect={() => setDeletingTemplate(template)}
                    >
                      Delete
                    </MenuItem>
                  </Menu>
                </div>

                <div className="flex flex-wrap gap-2">
                  {template.slots.map((slot) => (
                    <TagChip key={`${template.id}-${slot.position}`} color={slot.tag.color}>
                      {slot.position + 1}. {slot.tag.name}
                    </TagChip>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {!template.isDefault ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      loading={updateTemplate.isPending}
                      onClick={() => {
                        void handleMakeDefault(template);
                      }}
                    >
                      Make default
                    </Button>
                  ) : null}
                  <Link href={`/templates/${template.id}`}>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Pencil aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                    >
                      Edit template
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <DeleteTemplateDialog
        template={deletingTemplate}
        onOpenChange={(open) => {
          if (!open) setDeletingTemplate(null);
        }}
        isDeleting={deleteTemplate.isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
