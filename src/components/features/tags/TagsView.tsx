"use client";

import { Lock, Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { DeleteTagDialog } from "@/components/features/tags/DeleteTagDialog";
import { TagFormDialog } from "@/components/features/tags/TagFormDialog";
import {
  type BlockingTemplateRef,
  TagInUseDialog,
} from "@/components/features/tags/TagInUseDialog";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { HUE_STYLES } from "@/components/ui/hue-styles";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/components/ui/Toaster";
import { useDeleteTagMutation, useTagsQuery } from "@/hooks/useTags";
import { ApiClientError } from "@/lib/api/fetcher";
import { LIMITS } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";
import type { TagDTO } from "@/types/api";

function extractBlockingTemplates(details: unknown): BlockingTemplateRef[] {
  if (typeof details !== "object" || details === null) return [];
  const obj = details as Record<string, unknown>;
  if (!Array.isArray(obj.templates)) return [];

  const parsed: BlockingTemplateRef[] = [];
  for (const item of obj.templates) {
    if (
      typeof item === "object" &&
      item !== null &&
      typeof (item as Record<string, unknown>).id === "string" &&
      typeof (item as Record<string, unknown>).name === "string"
    ) {
      parsed.push({
        id: (item as Record<string, unknown>).id as string,
        name: (item as Record<string, unknown>).name as string,
      });
    }
  }
  return parsed;
}

function formatDishCount(count: number | undefined): string {
  const n = count ?? 0;
  return `${n} ${n === 1 ? "dish" : "dishes"}`;
}

/**
 * Tags Manager screen (`S15`, docs/01 §6, docs/04 §7.10, docs/07 #20).
 */
export function TagsView({ initialTags }: { initialTags: TagDTO[] }) {
  const { data: tags = initialTags, isLoading, isError, refetch } = useTagsQuery(initialTags);
  const deleteTag = useDeleteTagMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<TagDTO | null>(null);
  const [deletingTag, setDeletingTag] = useState<TagDTO | null>(null);
  const [blockedState, setBlockedState] = useState<{
    tagName: string;
    templates: BlockingTemplateRef[];
  } | null>(null);

  const builtInTags = tags.filter((tag) => tag.isSystem);
  const customTags = tags.filter((tag) => !tag.isSystem);
  const atLimit = customTags.length >= LIMITS.CUSTOM_TAGS_PER_USER_MAX;

  function openCreateDialog() {
    setEditingTag(null);
    setFormOpen(true);
  }

  function openEditDialog(tag: TagDTO) {
    setEditingTag(tag);
    setFormOpen(true);
  }

  async function handleConfirmDelete(tag: TagDTO) {
    try {
      await deleteTag.mutateAsync(tag.id);
      setDeletingTag(null);
      toast.success("Tag deleted");
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "TAG_IN_USE_BY_TEMPLATE") {
        setDeletingTag(null);
        setBlockedState({
          tagName: tag.name,
          templates: extractBlockingTemplates(err.details),
        });
        return;
      }
      toast.error(err instanceof ApiClientError ? err.message : "Couldn't delete tag. Try again.");
    }
  }

  if (isLoading && tags.length === 0) {
    return (
      <div className="mx-auto max-w-[720px] space-y-6">
        <PageHeader title="Tags" />
        <Skeleton className="h-72 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (isError && tags.length === 0) {
    return (
      <div className="mx-auto max-w-[720px] space-y-6">
        <PageHeader title="Tags" />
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
        title="Tags"
        subtitle="Built-in tags power meal plans; add custom tags for anything else."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={atLimit}
            leftIcon={<Plus aria-hidden="true" className="size-5" strokeWidth={2.5} />}
            onClick={openCreateDialog}
          >
            New tag
          </Button>
        }
      />

      {atLimit ? (
        <Banner tone="warning">
          You&apos;ve reached the limit of {LIMITS.CUSTOM_TAGS_PER_USER_MAX} custom tags. Delete one
          to add another.
        </Banner>
      ) : null}

      {/* Built-in system tags (locked, ordered by system_rank 1..6 per AC-TAG-01) */}
      <section aria-labelledby="built-in-tags-heading" className="space-y-3">
        <h2 id="built-in-tags-heading" className="text-h2 font-extrabold text-eel">
          Built-in
        </h2>
        <Card padding="sm" className="space-y-2">
          {builtInTags.map((tag) => {
            const hue = HUE_STYLES[tag.color];
            return (
              <div
                key={tag.id}
                className="flex min-h-12 items-center justify-between gap-3 rounded-lg bg-polar px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={cn("size-3.5 shrink-0 rounded-full", hue.faceBg)}
                  />
                  <span className="truncate text-body font-bold text-eel">{tag.name}</span>
                  <Lock
                    aria-label="Built-in locked tag"
                    className="size-4 shrink-0 text-wolf"
                    strokeWidth={2.25}
                  />
                </div>
                <span className="shrink-0 tabular-nums text-small font-semibold text-wolf">
                  {formatDishCount(tag.dishCount)}
                </span>
              </div>
            );
          })}
        </Card>
      </section>

      {/* Custom tags owned by the user */}
      <section aria-labelledby="custom-tags-heading" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="custom-tags-heading" className="text-h2 font-extrabold text-eel">
            Your tags
          </h2>
          <span className="tabular-nums text-small font-bold text-wolf">
            {customTags.length} of {LIMITS.CUSTOM_TAGS_PER_USER_MAX}
          </span>
        </div>

        {customTags.length === 0 ? (
          <Card>
            <EmptyState
              hue="sun"
              icon={<Tags aria-hidden="true" className="size-10" strokeWidth={2.25} />}
              title="No custom tags yet"
              body="Create tags like Breakfast or Quick to organize your dishes and templates."
              action={
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  fullWidth
                  leftIcon={<Plus aria-hidden="true" className="size-5" strokeWidth={2.5} />}
                  onClick={openCreateDialog}
                >
                  New tag
                </Button>
              }
            />
          </Card>
        ) : (
          <Card padding="sm" className="space-y-2.5">
            {customTags.map((tag) => {
              const hue = HUE_STYLES[tag.color];
              return (
                <div
                  key={tag.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-swan bg-polar px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={cn("size-3.5 shrink-0 rounded-full", hue.faceBg)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body font-bold text-eel">{tag.name}</p>
                      <p className="tabular-nums text-small text-wolf">
                        {formatDishCount(tag.dishCount)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Pencil aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                      onClick={() => openEditDialog(tag)}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-tomato-ink hover:bg-tomato-tint/60"
                      leftIcon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                      onClick={() => setDeletingTag(tag)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </section>

      <TagFormDialog open={formOpen} onOpenChange={setFormOpen} editingTag={editingTag} />

      <DeleteTagDialog
        tag={deletingTag}
        onOpenChange={(open) => {
          if (!open) setDeletingTag(null);
        }}
        isDeleting={deleteTag.isPending}
        onConfirm={handleConfirmDelete}
      />

      <TagInUseDialog
        tagName={blockedState?.tagName ?? null}
        templates={blockedState?.templates ?? []}
        onClose={() => setBlockedState(null)}
      />
    </div>
  );
}
