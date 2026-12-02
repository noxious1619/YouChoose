"use client";

import { ArrowDown, ArrowLeft, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { DeleteTemplateDialog } from "@/components/features/templates/DeleteTemplateDialog";
import { formatTemplateSlotSummary } from "@/components/features/templates/template-summary";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { HUE_STYLES } from "@/components/ui/hue-styles";
import { IconButton } from "@/components/ui/IconButton";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { TagChip } from "@/components/ui/TagChip";
import { toast } from "@/components/ui/Toaster";
import { useTagsQuery } from "@/hooks/useTags";
import {
  useCreateTemplateMutation,
  useDeleteTemplateMutation,
  useUpdateTemplateMutation,
} from "@/hooks/useTemplates";
import { ApiClientError } from "@/lib/api/fetcher";
import { LIMITS } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";
import { templateSaveSchema } from "@/lib/validation/template";
import type { TagDTO, TagRef, TemplateDTO } from "@/types/api";

interface EditorSlot {
  uid: string;
  tag: TagRef;
}

export interface TemplateEditorProps {
  mode: "create" | "edit";
  initialTags: TagDTO[];
  initialTemplate?: TemplateDTO;
  existingTemplateCount?: number;
}

/**
 * Shared Create / Edit Daily Template builder (`S14`, docs/01 §6, docs/04 §7.9, docs/07 #21):
 * tap-to-append 1..12 tag slots, accessible ↑/↓ reorder buttons (zero drag-and-drop),
 * live grouped summary, and `"Use as my default"` switch.
 */
export function TemplateEditor({
  mode,
  initialTags,
  initialTemplate,
  existingTemplateCount = 0,
}: TemplateEditorProps) {
  const router = useRouter();
  const { data: tags = initialTags } = useTagsQuery(initialTags);
  const createTemplate = useCreateTemplateMutation();
  const updateTemplate = useUpdateTemplateMutation();
  const deleteTemplate = useDeleteTemplateMutation();

  const uidCounter = useRef(0);
  function makeUid(): string {
    uidCounter.current += 1;
    return `slot-${uidCounter.current}`;
  }

  const [name, setName] = useState(initialTemplate?.name ?? "");
  const [isDefault, setIsDefault] = useState(initialTemplate?.isDefault ?? false);
  const [slots, setSlots] = useState<EditorSlot[]>(() =>
    (initialTemplate?.slots ?? []).map((slot, index) => ({
      uid: `init-${index}`,
      tag: slot.tag,
    })),
  );

  const [nameError, setNameError] = useState<string | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const atTemplateLimit =
    mode === "create" && existingTemplateCount >= LIMITS.TEMPLATES_PER_USER_MAX;
  const atSlotLimit = slots.length >= LIMITS.SLOTS_PER_TEMPLATE_MAX;
  const isSubmitting = createTemplate.isPending || updateTemplate.isPending;

  const initialTagIds = (initialTemplate?.slots ?? []).map((slot) => slot.tag.id);
  const currentTagIds = slots.map((slot) => slot.tag.id);
  const isDirty =
    name.trim() !== (initialTemplate?.name ?? "") ||
    isDefault !== (initialTemplate?.isDefault ?? false) ||
    JSON.stringify(currentTagIds) !== JSON.stringify(initialTagIds);

  function handleBackOrCancel() {
    if (isDirty) {
      setDiscardOpen(true);
      return;
    }
    router.push("/templates");
  }

  function handleAppendTag(tag: TagDTO) {
    if (atSlotLimit) return;
    setSlotsError(null);
    setSlots((prev) => [
      ...prev,
      {
        uid: makeUid(),
        tag: { id: tag.id, name: tag.name, color: tag.color },
      },
    ]);
  }

  function handleMoveSlot(index: number, delta: -1 | 1) {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= slots.length) return;
    setSlots((prev) => {
      const copy = [...prev];
      const current = copy[index];
      const swapTarget = copy[targetIndex];
      if (!current || !swapTarget) return prev;
      copy[index] = swapTarget;
      copy[targetIndex] = current;
      return copy;
    });
  }

  function handleRemoveSlot(index: number) {
    setSlots((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave() {
    setNameError(null);
    setSlotsError(null);

    const parsed = templateSaveSchema.safeParse({
      name,
      isDefault,
      tagIds: slots.map((slot) => slot.tag.id),
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "name" && !nameError) {
          setNameError(issue.message);
        } else if (key === "tagIds" && !slotsError) {
          setSlotsError(issue.message);
        }
      }
      return;
    }

    try {
      if (mode === "edit" && initialTemplate) {
        await updateTemplate.mutateAsync({
          id: initialTemplate.id,
          ...parsed.data,
        });
      } else {
        await createTemplate.mutateAsync(parsed.data);
      }

      toast.success("Template saved");
      router.push("/templates");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === "TEMPLATE_NAME_TAKEN") {
          setNameError(err.message);
          return;
        }
        toast.error(err.message);
        return;
      }
      toast.error("Couldn't save. Your changes are still here — try again.");
    }
  }

  async function handleDeleteConfirm(template: TemplateDTO) {
    try {
      await deleteTemplate.mutateAsync(template.id);
      toast.success("Template deleted");
      setDeleteOpen(false);
      router.push("/templates");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Couldn't delete template. Try again.",
      );
    }
  }

  const summaryLine = formatTemplateSlotSummary(slots.map((slot) => slot.tag));

  return (
    <div className="mx-auto max-w-[1000px] pb-28 md:pb-6">
      {/* Header matching PageHeader + Discard guard */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <IconButton
            label="Back to Templates"
            variant="secondary"
            shape="circle"
            onClick={handleBackOrCancel}
          >
            <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={2.25} />
          </IconButton>
          <h1 className="text-[1.5rem] leading-[2rem] font-extrabold text-eel md:text-h1">
            {mode === "create" ? "New template" : "Edit template"}
          </h1>
        </div>

        {mode === "edit" && initialTemplate ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-tomato-ink hover:bg-tomato-tint/60"
            leftIcon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
            onClick={() => setDeleteOpen(true)}
          >
            Delete template
          </Button>
        ) : null}
      </header>

      {atTemplateLimit ? (
        <Banner tone="warning" className="mb-6">
          You&apos;ve reached the limit of {LIMITS.TEMPLATES_PER_USER_MAX} templates. Delete an
          existing template before creating a new one.
        </Banner>
      ) : null}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1.25fr_1fr] md:items-start">
        {/* Left column: Name, ordered slots, default switch, desktop action buttons */}
        <div className="min-w-0 space-y-5">
          <Card padding="lg" className="space-y-4">
            <Input
              label="Template name"
              type="text"
              maxLength={LIMITS.TEMPLATE_NAME_MAX}
              placeholder="e.g., Standard day"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (nameError) setNameError(null);
              }}
              helperText={`${name.trim().length}/${LIMITS.TEMPLATE_NAME_MAX} characters`}
              error={nameError ?? undefined}
            />

            <div className="rounded-lg border-2 border-swan bg-polar px-4 py-3">
              <p className="text-small font-extrabold text-eel">Your day</p>
              <p className="mt-0.5 text-small text-wolf">{summaryLine}</p>
            </div>
          </Card>

          <Card padding="lg" className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-h2 font-extrabold text-eel">Meal sequence</h2>
              <span className="tabular-nums text-small font-bold text-wolf">
                {slots.length} of {LIMITS.SLOTS_PER_TEMPLATE_MAX} slots
              </span>
            </div>

            {slotsError ? <Banner tone="error">{slotsError}</Banner> : null}

            {slots.length === 0 ? (
              <div className="rounded-lg border-2 border-dashed border-swan bg-polar px-4 py-8 text-center text-body text-wolf">
                Tap a tag in &ldquo;Add a meal&rdquo; to add your first slot.
              </div>
            ) : (
              <ol className="space-y-2.5">
                {slots.map((slot, index) => (
                  <li
                    key={slot.uid}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-swan bg-polar p-2.5 sm:flex-nowrap sm:px-3.5"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-swan bg-snow text-caption tabular-nums text-eel">
                        {index + 1}
                      </span>
                      <TagChip color={slot.tag.color} leadingDot className="min-w-0">
                        {slot.tag.name}
                      </TagChip>
                    </div>

                    <div className="ml-auto flex shrink-0 items-center gap-1.5">
                      <IconButton
                        label={`Move ${slot.tag.name} slot ${index + 1} up`}
                        variant="secondary"
                        disabled={index === 0}
                        onClick={() => handleMoveSlot(index, -1)}
                      >
                        <ArrowUp aria-hidden="true" className="size-4" strokeWidth={2.5} />
                      </IconButton>

                      <IconButton
                        label={`Move ${slot.tag.name} slot ${index + 1} down`}
                        variant="secondary"
                        disabled={index === slots.length - 1}
                        onClick={() => handleMoveSlot(index, 1)}
                      >
                        <ArrowDown aria-hidden="true" className="size-4" strokeWidth={2.5} />
                      </IconButton>

                      <IconButton
                        label={`Remove ${slot.tag.name} slot ${index + 1}`}
                        variant="secondary"
                        className="text-tomato-ink hover:border-tomato-face"
                        onClick={() => handleRemoveSlot(index)}
                      >
                        <X aria-hidden="true" className="size-4" strokeWidth={2.5} />
                      </IconButton>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card padding="md">
            <Switch
              checked={isDefault}
              onCheckedChange={setIsDefault}
              label="Use as my default"
              description={
                initialTemplate?.isDefault
                  ? "At least one template stays default while you have templates."
                  : "Pre-selected automatically whenever you generate a new meal plan."
              }
            />
          </Card>

          {/* Desktop actions */}
          <div className="hidden items-center justify-end gap-3 md:flex">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isSubmitting}
              onClick={handleBackOrCancel}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={atTemplateLimit}
              loading={isSubmitting}
              onClick={() => {
                void handleSave();
              }}
            >
              Save template
            </Button>
          </div>
        </div>

        {/* Right column: Tap-to-add meal chip tray */}
        <Card padding="lg" className="space-y-4 md:sticky md:top-6">
          <div>
            <h2 className="text-h2 font-extrabold text-eel">Add a meal</h2>
            <p className="mt-0.5 text-small text-wolf">
              Tap a tag to append it to your daily sequence (max {LIMITS.SLOTS_PER_TEMPLATE_MAX}).
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => {
              const hue = HUE_STYLES[tag.color];
              return (
                <button
                  key={tag.id}
                  type="button"
                  disabled={atSlotLimit}
                  onClick={() => handleAppendTag(tag)}
                  className={cn(
                    "mb-[2px] inline-flex min-h-11 select-none items-center gap-1.5 rounded-full border-2 px-3.5 text-small font-bold transition-[transform,box-shadow,filter] duration-instant ease-press focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-50",
                    hue.tintBg,
                    hue.faceBorder,
                    hue.chipShadow,
                    hue.inkText,
                  )}
                >
                  <Plus aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.5} />
                  <span>{tag.name}</span>
                </button>
              );
            })}
          </div>

          {atSlotLimit ? (
            <Banner tone="info">
              Maximum of {LIMITS.SLOTS_PER_TEMPLATE_MAX} meals reached. Remove one to add another.
            </Banner>
          ) : null}
        </Card>
      </div>

      {/* Mobile sticky action bar above bottom nav */}
      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 border-t-2 border-swan bg-snow/95 px-4 py-3 backdrop-blur-xs md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
          <Button
            type="button"
            variant="secondary"
            size="md"
            fullWidth
            disabled={isSubmitting}
            onClick={handleBackOrCancel}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            fullWidth
            disabled={atTemplateLimit}
            loading={isSubmitting}
            onClick={() => {
              void handleSave();
            }}
          >
            Save template
          </Button>
        </div>
      </div>

      <Dialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard changes?"
        description="You have unsaved edits."
        footer={
          <>
            <Button
              type="button"
              variant="danger"
              size="md"
              onClick={() => {
                setDiscardOpen(false);
                router.push("/templates");
              }}
            >
              Discard
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setDiscardOpen(false)}
            >
              Keep editing
            </Button>
          </>
        }
      />

      {mode === "edit" && initialTemplate ? (
        <DeleteTemplateDialog
          template={deleteOpen ? initialTemplate : null}
          onOpenChange={setDeleteOpen}
          isDeleting={deleteTemplate.isPending}
          onConfirm={handleDeleteConfirm}
        />
      ) : null}
    </div>
  );
}
