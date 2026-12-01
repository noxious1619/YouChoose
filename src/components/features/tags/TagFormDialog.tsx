"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/Button";
import { ColorSwatchPicker } from "@/components/ui/ColorSwatchPicker";
import { Input } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Sheet";
import { TagChip } from "@/components/ui/TagChip";
import { toast } from "@/components/ui/Toaster";
import { useCreateTagMutation, useUpdateTagMutation } from "@/hooks/useTags";
import { ApiClientError } from "@/lib/api/fetcher";
import { LIMITS, TAG_COLORS } from "@/lib/constants";
import { createTagSchema } from "@/lib/validation/tag";
import type { TagDTO } from "@/types/api";

type TagFormInput = z.input<typeof createTagSchema>;
type TagFormOutput = z.output<typeof createTagSchema>;

export interface TagFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTag?: TagDTO | null;
  onSaved?: (tag: TagDTO) => void;
}

/**
 * Create / Edit Custom Tag modal (bottom sheet on mobile, centered 480 px dialog on >= md).
 * Reusable on S15 Tags page and S7 Dish form (`+ New tag`).
 */
export function TagFormDialog({
  open,
  onOpenChange,
  editingTag = null,
  onSaved,
}: TagFormDialogProps) {
  const createTag = useCreateTagMutation();
  const updateTag = useUpdateTagMutation();
  const isEditing = Boolean(editingTag);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<TagFormInput, unknown, TagFormOutput>({
    resolver: zodResolver(createTagSchema),
    defaultValues: {
      name: editingTag?.name ?? "",
      color: editingTag?.color ?? TAG_COLORS[0],
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: editingTag?.name ?? "",
        color: editingTag?.color ?? TAG_COLORS[0],
      });
    }
  }, [open, editingTag, reset]);

  const watchedName = useWatch({ control, name: "name" }) ?? "";
  const watchedColor = useWatch({ control, name: "color" }) ?? TAG_COLORS[0];

  async function onSubmit(values: TagFormOutput) {
    try {
      const saved =
        isEditing && editingTag
          ? await updateTag.mutateAsync({ id: editingTag.id, ...values })
          : await createTag.mutateAsync(values);

      toast.success("Tag saved");
      onOpenChange(false);
      onSaved?.(saved);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === "TAG_NAME_TAKEN") {
          setError("name", { message: err.message });
          return;
        }
        if (err.code === "VALIDATION_ERROR") {
          setError("name", { message: err.message });
          return;
        }
        toast.error(err.message);
        return;
      }
      toast.error("Couldn't save. Your changes are still here — try again.");
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? "Edit tag" : "New tag"}
      subtitle="Tags help organize dishes and meal slots."
    >
      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
        className="space-y-5"
      >
        <div className="flex items-center justify-between rounded-lg border-2 border-swan bg-polar px-4 py-3">
          <span className="text-small font-bold text-wolf">Preview</span>
          <TagChip color={watchedColor} leadingDot>
            {watchedName.trim() || "Tag name"}
          </TagChip>
        </div>

        <Input
          label="Name"
          type="text"
          maxLength={LIMITS.TAG_NAME_MAX}
          placeholder="e.g., Breakfast"
          helperText={`${watchedName.trim().length}/${LIMITS.TAG_NAME_MAX} characters`}
          error={errors.name?.message}
          {...register("name")}
        />

        <div className="space-y-2">
          <p className="text-small font-bold text-eel">Pick a color</p>
          <ColorSwatchPicker
            value={watchedColor}
            onChange={(color) => setValue("color", color, { shouldDirty: true })}
          />
        </div>

        <div className="flex flex-col gap-2.5 pt-2 sm:flex-row-reverse sm:justify-start">
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={isSubmitting}
            className="w-full sm:w-auto"
          >
            Save tag
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
