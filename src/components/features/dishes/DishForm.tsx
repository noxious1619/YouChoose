"use client";

import { ArrowLeft, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { IngredientRow, type IngredientDraftRow } from "@/components/features/dishes/IngredientRow";
import { PhotoPicker } from "@/components/features/dishes/PhotoPicker";
import { TagFormDialog } from "@/components/features/tags/TagFormDialog";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { FilterChip } from "@/components/ui/FilterChip";
import { IconButton } from "@/components/ui/IconButton";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { toast } from "@/components/ui/Toaster";
import {
  useDeleteDishImageMutation,
  useSaveDishMutation,
  useUploadDishImageMutation,
} from "@/hooks/useDishes";
import { useIngredientsQuery } from "@/hooks/useIngredients";
import { useTagsQuery } from "@/hooks/useTags";
import { ApiClientError } from "@/lib/api/fetcher";
import { LIMITS } from "@/lib/constants";
import { normalize } from "@/lib/domain/normalize";
import { parseYouTubeUrl, youtubeThumbnailUrl } from "@/lib/domain/youtube";
import { dishSaveSchema } from "@/lib/validation/dish";
import type { DishDTO, IngredientSuggestionDTO, TagDTO } from "@/types/api";

interface FormFieldErrors {
  name?: string;
  instructions?: string;
  youtubeUrl?: string;
  tagIds?: string;
  ingredients?: string;
  rows: Record<string, { name?: string; quantity?: string }>;
}

function createEmptyRow(keySeed: number): IngredientDraftRow {
  return {
    key: `row-${keySeed}`,
    name: "",
    quantity: "",
    unit: "g",
    unitTouched: false,
  };
}

function buildInitialRows(initialDish?: DishDTO): IngredientDraftRow[] {
  if (!initialDish || initialDish.ingredients.length === 0) {
    return [createEmptyRow(1)];
  }
  return initialDish.ingredients.map((item, idx) => ({
    key: `existing-${item.id || idx}`,
    name: item.name,
    quantity: item.unit === "pinch" || item.quantity === null ? "" : String(item.quantity),
    unit: item.unit,
    unitTouched: true,
  }));
}

function serializeDraftSnapshot(state: {
  name: string;
  rows: readonly IngredientDraftRow[];
  tagIds: readonly string[];
  instructions: string;
  youtubeUrl: string;
  pendingFile: File | null;
  removeExisting: boolean;
}): string {
  return JSON.stringify({
    name: state.name,
    rows: state.rows.map((r) => [r.name, r.unit === "pinch" ? "" : r.quantity, r.unit]),
    tagIds: state.tagIds,
    instructions: state.instructions,
    youtubeUrl: state.youtubeUrl,
    hasPendingFile: Boolean(state.pendingFile),
    removeExisting: state.removeExisting,
  });
}

export interface DishFormProps {
  initialDish?: DishDTO;
  initialTags: TagDTO[];
  initialIngredients: IngredientSuggestionDTO[];
  existingDishCount?: number;
}

/**
 * Create / Edit Dish form (`S7`, docs/01 §6, docs/04 §7.4, docs/07 #15/#30/#36).
 * Validates with `dishSaveSchema`, runs sequential JSON -> multipart photo upload with
 * decoupled failure recovery, and opens a discard confirmation modal on unsaved navigation.
 */
export function DishForm({
  initialDish,
  initialTags,
  initialIngredients,
  existingDishCount = 0,
}: DishFormProps) {
  const router = useRouter();
  const formId = useId();
  const isEdit = Boolean(initialDish);

  const { data: tags = initialTags } = useTagsQuery(initialTags);
  const { data: allSuggestions = initialIngredients } = useIngredientsQuery(initialIngredients);

  const saveDish = useSaveDishMutation();
  const uploadDishImage = useUploadDishImageMutation();
  const deleteDishImage = useDeleteDishImageMutation();

  const rowKeyCounterRef = useRef(2);
  const rowInputRefs = useRef<Map<string, HTMLInputElement | null>>(new Map());
  const pendingFocusKeyRef = useRef<string | null>(null);

  const [name, setName] = useState(initialDish?.name ?? "");
  const [rows, setRows] = useState<IngredientDraftRow[]>(() => buildInitialRows(initialDish));
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(
    () => initialDish?.tags.map((t) => t.id) ?? [],
  );
  const [instructions, setInstructions] = useState(initialDish?.instructions ?? "");
  const [youtubeUrl, setYoutubeUrl] = useState(initialDish?.youtubeUrl ?? "");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [errors, setErrors] = useState<FormFieldErrors>({ rows: {} });
  const [newTagDialogOpen, setNewTagDialogOpen] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [youtubeTouched, setYoutubeTouched] = useState(false);

  const initialSnapshot = useMemo(
    () =>
      serializeDraftSnapshot({
        name: initialDish?.name ?? "",
        rows: buildInitialRows(initialDish),
        tagIds: initialDish?.tags.map((t) => t.id) ?? [],
        instructions: initialDish?.instructions ?? "",
        youtubeUrl: initialDish?.youtubeUrl ?? "",
        pendingFile: null,
        removeExisting: false,
      }),
    [initialDish],
  );

  const currentSnapshot = serializeDraftSnapshot({
    name,
    rows,
    tagIds: selectedTagIds,
    instructions,
    youtubeUrl,
    pendingFile,
    removeExisting: removeExistingImage,
  });

  const isDirty = currentSnapshot !== initialSnapshot;
  const isSubmitting = saveDish.isPending || uploadDishImage.isPending || deleteDishImage.isPending;
  const atCreateLimit = !isEdit && existingDishCount >= LIMITS.DISHES_PER_USER;
  const atCustomTagLimit =
    tags.filter((tag) => !tag.isSystem).length >= LIMITS.CUSTOM_TAGS_PER_USER_MAX;

  // Focus newly added ingredient row cleanly after render.
  useEffect(() => {
    const focusKey = pendingFocusKeyRef.current;
    if (!focusKey) return;
    pendingFocusKeyRef.current = null;
    rowInputRefs.current.get(focusKey)?.focus();
  }, [rows]);

  // Warn before closing tab when edits exist.
  useEffect(() => {
    if (!isDirty || isSubmitting) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, isSubmitting]);

  const parsedYouTubePreview = useMemo(() => {
    const trimmed = youtubeUrl.trim();
    if (!trimmed) return null;
    return parseYouTubeUrl(trimmed);
  }, [youtubeUrl]);

  const youtubeInlineHint =
    youtubeTouched && youtubeUrl.trim().length > 0 && !parsedYouTubePreview
      ? "That doesn't look like a YouTube link"
      : undefined;

  // Detect duplicate (normalize(name), unit) pairs so we show a friendly non-blocking info notice (AC-DISH-04).
  const duplicateNotice = useMemo(() => {
    const seen = new Map<string, { display: string; unit: string; count: number }>();
    for (const row of rows) {
      const normalized = normalize(row.name);
      if (!normalized) continue;
      const compoundKey = `${normalized}::${row.unit}`;
      const existing = seen.get(compoundKey);
      if (existing) {
        existing.count += 1;
      } else {
        seen.set(compoundKey, { display: row.name.trim(), unit: row.unit, count: 1 });
      }
    }
    for (const entry of seen.values()) {
      if (entry.count >= 2) {
        return `${entry.display} (${entry.unit}) appears twice. They'll be added together.`;
      }
    }
    return null;
  }, [rows]);

  const cancelTarget = initialDish ? `/dishes/${initialDish.id}` : "/dishes";

  function handleAttemptLeave() {
    if (isSubmitting) return;
    if (isDirty) {
      setDiscardDialogOpen(true);
      return;
    }
    router.push(cancelTarget);
  }

  function handleAppendIngredientRow(focusNewRow: boolean) {
    if (rows.length >= LIMITS.INGREDIENTS_PER_DISH_MAX) return;
    const nextKey = rowKeyCounterRef.current++;
    const nextRow = createEmptyRow(nextKey);
    if (focusNewRow) {
      pendingFocusKeyRef.current = nextRow.key;
    }
    setRows((prev) => [...prev, nextRow]);
  }

  function handleToggleTag(tagId: string) {
    setErrors((prev) => ({ ...prev, tagIds: undefined }));
    setSelectedTagIds((prev) => {
      if (prev.includes(tagId)) {
        return prev.filter((id) => id !== tagId);
      }
      if (prev.length >= LIMITS.TAGS_PER_DISH_MAX) {
        toast.info(`You can select up to ${LIMITS.TAGS_PER_DISH_MAX} tags per dish.`);
        return prev;
      }
      return [...prev, tagId];
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || atCreateLimit) return;

    const rawCandidate = {
      name,
      instructions: instructions.trim() ? instructions : null,
      youtubeUrl: youtubeUrl.trim() ? youtubeUrl.trim() : null,
      tagIds: selectedTagIds,
      ingredients: rows.map((row) => {
        if (row.unit === "pinch") {
          return { name: row.name, quantity: null, unit: row.unit };
        }
        const trimmedQty = row.quantity.trim();
        return {
          name: row.name,
          quantity: trimmedQty === "" ? null : Number(trimmedQty),
          unit: row.unit,
        };
      }),
    };

    const parsed = dishSaveSchema.safeParse(rawCandidate);
    if (!parsed.success) {
      const nextErrors: FormFieldErrors = { rows: {} };
      for (const issue of parsed.error.issues) {
        const [first, second, third] = issue.path;
        if (first === "name" && !nextErrors.name) {
          nextErrors.name = issue.message;
        } else if (first === "instructions" && !nextErrors.instructions) {
          nextErrors.instructions = issue.message;
        } else if (first === "youtubeUrl" && !nextErrors.youtubeUrl) {
          nextErrors.youtubeUrl = issue.message;
        } else if (first === "tagIds" && !nextErrors.tagIds) {
          nextErrors.tagIds = issue.message;
        } else if (first === "ingredients") {
          if (typeof second === "number") {
            const targetRow = rows[second];
            if (targetRow) {
              const rowErr = nextErrors.rows[targetRow.key] ?? {};
              if (third === "name" && !rowErr.name) rowErr.name = issue.message;
              if (third === "quantity" && !rowErr.quantity) rowErr.quantity = issue.message;
              nextErrors.rows[targetRow.key] = rowErr;
            }
          } else if (!nextErrors.ingredients) {
            nextErrors.ingredients = issue.message;
          }
        }
      }
      setErrors(nextErrors);
      toast.error("Check the highlighted fields and try again.");
      return;
    }

    setErrors({ rows: {} });

    let savedDish: DishDTO;
    try {
      savedDish = await saveDish.mutateAsync({
        id: initialDish?.id,
        body: parsed.data,
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        toast.error(err.message);
      } else {
        toast.error("Couldn't save. Your changes are still here — try again.");
      }
      return;
    }

    // Sequential photo mutation after dish JSON persists cleanly (docs/05 §4, S7).
    if (pendingFile) {
      try {
        await uploadDishImage.mutateAsync({ dishId: savedDish.id, file: pendingFile });
      } catch {
        toast.error("Dish saved, but the photo didn't upload. Try adding it again.");
        if (!isEdit) {
          router.replace(`/dishes/${savedDish.id}/edit`);
        }
        return;
      }
    } else if (isEdit && removeExistingImage && initialDish?.imageUrl) {
      try {
        await deleteDishImage.mutateAsync(savedDish.id);
      } catch {
        toast.error("Dish saved, but couldn't remove the old photo. Try again.");
        return;
      }
    }

    toast.success(isEdit ? "Dish updated" : "Dish saved");
    router.push(`/dishes/${savedDish.id}`);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <IconButton
            label={isEdit ? "Back to dish" : "Back to dishes"}
            variant="secondary"
            shape="circle"
            disabled={isSubmitting}
            onClick={handleAttemptLeave}
          >
            <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={2.25} />
          </IconButton>

          <h1 className="truncate text-[1.5rem] leading-[2rem] font-extrabold text-eel md:text-h1">
            {isEdit ? "Edit dish" : "Add dish"}
          </h1>
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          <Button variant="secondary" disabled={isSubmitting} onClick={handleAttemptLeave}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            loading={isSubmitting}
            disabled={atCreateLimit}
          >
            Save dish
          </Button>
        </div>
      </header>

      {atCreateLimit ? (
        <Banner tone="warning" title="Dish limit reached">
          You&apos;ve reached the {LIMITS.DISHES_PER_USER} dish limit. Delete a dish before adding a
          new one.
        </Banner>
      ) : null}

      <form
        id={formId}
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        className="space-y-6"
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
          <div className="space-y-6">
            <Card>
              <PhotoPicker
                dishId={initialDish?.id}
                dishName={name || initialDish?.name}
                existingImageUrl={initialDish?.imageUrl ?? null}
                pendingFile={pendingFile}
                removeExisting={removeExistingImage}
                error={photoError}
                disabled={isSubmitting}
                onChange={(next) => {
                  setPendingFile(next.pendingFile);
                  setRemoveExistingImage(next.removeExisting);
                }}
                onError={setPhotoError}
              />
            </Card>

            <Card className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-card-title font-extrabold text-eel">Tags</h2>
                  <p className="text-caption text-wolf">
                    Pick up to {LIMITS.TAGS_PER_DISH_MAX} ({selectedTagIds.length}/
                    {LIMITS.TAGS_PER_DISH_MAX})
                  </p>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isSubmitting || atCustomTagLimit}
                  leftIcon={<Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />}
                  onClick={() => setNewTagDialogOpen(true)}
                >
                  New tag
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => {
                  const selected = selectedTagIds.includes(tag.id);
                  const limitBlocked =
                    !selected && selectedTagIds.length >= LIMITS.TAGS_PER_DISH_MAX;
                  return (
                    <FilterChip
                      key={tag.id}
                      color={tag.color}
                      selected={selected}
                      disabled={isSubmitting || limitBlocked}
                      onClick={() => handleToggleTag(tag.id)}
                    >
                      {tag.name}
                    </FilterChip>
                  );
                })}
              </div>

              {errors.tagIds ? (
                <p role="alert" className="text-small font-semibold text-tomato-ink">
                  {errors.tagIds}
                </p>
              ) : null}

              {selectedTagIds.length === 0 ? (
                <Banner tone="info">Add a tag so this dish can be picked for meal plans.</Banner>
              ) : null}
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <Input
                label="Dish name"
                required
                maxLength={LIMITS.DISH_NAME_MAX}
                placeholder="e.g. Palak Paneer"
                value={name}
                disabled={isSubmitting}
                error={errors.name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
              />
            </Card>

            <Card className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-h2 font-extrabold text-eel">Ingredients</h2>
                  <p className="text-small font-semibold text-wolf">
                    Entered for 1 person · press Enter in a name field to add the next row
                  </p>
                </div>
                <span className="text-caption tabular-nums text-wolf">
                  {rows.length}/{LIMITS.INGREDIENTS_PER_DISH_MAX}
                </span>
              </div>

              {duplicateNotice ? <Banner tone="info">{duplicateNotice}</Banner> : null}

              {errors.ingredients ? (
                <Banner tone="error" role="alert">
                  {errors.ingredients}
                </Banner>
              ) : null}

              <div className="space-y-3">
                {rows.map((row, index) => {
                  const rowError = errors.rows[row.key];
                  return (
                    <IngredientRow
                      key={row.key}
                      index={index}
                      row={row}
                      allSuggestions={allSuggestions}
                      nameError={rowError?.name}
                      quantityError={rowError?.quantity}
                      canRemove={rows.length > 1}
                      disabled={isSubmitting}
                      inputRef={(el) => {
                        if (el) rowInputRefs.current.set(row.key, el);
                        else rowInputRefs.current.delete(row.key);
                      }}
                      onChange={(updated) => {
                        setRows((prev) =>
                          prev.map((item) => (item.key === row.key ? updated : item)),
                        );
                        if (rowError) {
                          setErrors((prev) => {
                            const nextRows = { ...prev.rows };
                            delete nextRows[row.key];
                            return { ...prev, ingredients: undefined, rows: nextRows };
                          });
                        }
                      }}
                      onRemove={() => {
                        if (rows.length <= 1) return;
                        setRows((prev) => prev.filter((item) => item.key !== row.key));
                      }}
                      onEnterAppend={() => handleAppendIngredientRow(true)}
                    />
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isSubmitting || rows.length >= LIMITS.INGREDIENTS_PER_DISH_MAX}
                  leftIcon={<Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />}
                  onClick={() => handleAppendIngredientRow(true)}
                >
                  Add ingredient
                </Button>

                {rows.length >= LIMITS.INGREDIENTS_PER_DISH_MAX ? (
                  <span className="text-caption text-wolf">
                    Maximum {LIMITS.INGREDIENTS_PER_DISH_MAX} ingredients
                  </span>
                ) : null}
              </div>
            </Card>

            <Card className="space-y-5">
              <Textarea
                label="Instructions (optional)"
                maxLength={LIMITS.INSTRUCTIONS_MAX}
                currentLength={instructions.length}
                placeholder="Cooking notes, seasoning order, prep tips..."
                value={instructions}
                disabled={isSubmitting}
                error={errors.instructions}
                onChange={(event) => {
                  setInstructions(event.target.value);
                  if (errors.instructions) {
                    setErrors((prev) => ({ ...prev, instructions: undefined }));
                  }
                }}
              />

              <div className="space-y-3">
                <Input
                  label="YouTube link"
                  labelSuffix="(optional)"
                  maxLength={LIMITS.YOUTUBE_URL_MAX}
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={youtubeUrl}
                  disabled={isSubmitting}
                  error={errors.youtubeUrl ?? youtubeInlineHint}
                  onBlur={() => setYoutubeTouched(true)}
                  onChange={(event) => {
                    setYoutubeUrl(event.target.value);
                    if (errors.youtubeUrl) {
                      setErrors((prev) => ({ ...prev, youtubeUrl: undefined }));
                    }
                  }}
                />

                {parsedYouTubePreview ? (
                  <div className="space-y-1.5">
                    <p className="text-caption text-wolf">Video preview</p>
                    <div className="aspect-video w-full max-w-sm overflow-hidden rounded-lg border-2 border-swan bg-polar">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={youtubeThumbnailUrl(parsedYouTubePreview.videoId)}
                        alt="YouTube video preview thumbnail"
                        className="size-full object-cover"
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </Card>
          </div>
        </div>

        {/* Sticky mobile action bar anchored right above bottom nav (< 768 px, docs/04 §7.4) */}
        <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-10 -mx-4 flex items-center gap-3 border-t-2 border-swan bg-snow/95 px-4 py-3 backdrop-blur-sm md:hidden">
          <Button
            variant="secondary"
            fullWidth
            disabled={isSubmitting}
            onClick={handleAttemptLeave}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={isSubmitting}
            disabled={atCreateLimit}
          >
            Save dish
          </Button>
        </div>
      </form>

      <TagFormDialog
        open={newTagDialogOpen}
        onOpenChange={setNewTagDialogOpen}
        onSaved={(createdTag) => {
          setSelectedTagIds((prev) =>
            prev.includes(createdTag.id) || prev.length >= LIMITS.TAGS_PER_DISH_MAX
              ? prev
              : [...prev, createdTag.id],
          );
        }}
      />

      <Dialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        title="Discard changes?"
        description="You have unsaved edits on this dish. Leaving now will throw them away."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDiscardDialogOpen(false)}>
              Keep editing
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setDiscardDialogOpen(false);
                router.push(cancelTarget);
              }}
            >
              Discard changes
            </Button>
          </>
        }
      />
    </div>
  );
}
