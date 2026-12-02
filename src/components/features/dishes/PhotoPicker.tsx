"use client";

import { Camera, ImagePlus, RefreshCw, Trash2 } from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DishImage } from "@/components/ui/DishImage";
import { LIMITS } from "@/lib/constants";
import { DishImageProcessError, processDishImage } from "@/lib/image/process-dish-image";
import { cn } from "@/lib/utils/cn";

export interface PhotoPickerProps {
  dishId?: string;
  dishName?: string;
  existingImageUrl: string | null;
  pendingFile: File | null;
  removeExisting: boolean;
  error?: string | null;
  disabled?: boolean;
  onChange: (next: { pendingFile: File | null; removeExisting: boolean }) => void;
  onError: (message: string | null) => void;
}

/**
 * Single-photo picker/dropzone for Dish Editor (`S7`, `NN-09`, `AC-IMG-01..02`).
 * Validates and compresses JPEG/PNG/WebP in-browser (<= 15 MB raw -> <= 1200 px, <= 2 MB)
 * before showing a live preview.
 */
export function PhotoPicker({
  dishId = "new-dish",
  dishName = "Dish photo",
  existingImageUrl,
  pendingFile,
  removeExisting,
  error,
  disabled = false,
  onChange,
  onError,
}: PhotoPickerProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const previewObjectUrl = useMemo(
    () => (pendingFile ? URL.createObjectURL(pendingFile) : null),
    [pendingFile],
  );

  useEffect(() => {
    return () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
      }
    };
  }, [previewObjectUrl]);

  const activeImageUrl = previewObjectUrl ?? (removeExisting ? null : existingImageUrl);

  async function handleFile(rawFile: File | undefined) {
    if (!rawFile) return;
    onError(null);
    setProcessing(true);
    try {
      const processed = await processDishImage(rawFile);
      onChange({ pendingFile: processed, removeExisting: false });
    } catch (err) {
      if (err instanceof DishImageProcessError) {
        onError(err.message);
      } else {
        onError("Couldn't read that photo. Try another JPEG, PNG, or WebP file.");
      }
    } finally {
      setProcessing(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    void handleFile(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(false);
    if (disabled || processing) return;
    const file = event.dataTransfer.files?.[0];
    void handleFile(file);
  }

  function handleRemove() {
    onError(null);
    onChange({
      pendingFile: null,
      removeExisting: Boolean(existingImageUrl),
    });
  }

  const maxMb = Math.round(LIMITS.PHOTO_RAW_MAX_BYTES / (1024 * 1024));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-card-title font-extrabold text-eel">Photo</h2>
        <span className="text-caption text-wolf">Optional</span>
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled || processing}
        onChange={handleFileChange}
        className="sr-only"
      />

      {activeImageUrl ? (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-lg border-2 border-swan bg-polar">
            {previewObjectUrl ? (
              <div className="aspect-[4/3] w-full overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewObjectUrl}
                  alt={dishName || "Selected dish preview"}
                  className="size-full object-cover"
                />
              </div>
            ) : (
              <DishImage
                dishId={dishId}
                dishName={dishName || "Dish photo"}
                imageUrl={activeImageUrl}
                variant="card"
                className="rounded-none"
              />
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={processing}
              disabled={disabled}
              leftIcon={<RefreshCw aria-hidden="true" className="size-4" strokeWidth={2.25} />}
              onClick={() => inputRef.current?.click()}
            >
              Replace photo
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={disabled || processing}
              leftIcon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
              onClick={handleRemove}
            >
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled && !processing) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={cn(
            "flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-5 text-center transition-colors duration-instant",
            dragActive ? "border-sky-ink bg-sky-tint" : "border-line-strong bg-polar",
          )}
        >
          <div className="flex size-14 items-center justify-center rounded-xl border-2 border-swan bg-snow text-leaf-ink shadow-chip-swan">
            {processing ? (
              <Camera aria-hidden="true" className="size-7 animate-pulse" strokeWidth={2.25} />
            ) : (
              <ImagePlus aria-hidden="true" className="size-7" strokeWidth={2.25} />
            )}
          </div>

          <div className="space-y-1">
            <p className="text-body font-extrabold text-eel">
              {processing ? "Preparing photo..." : "Add a photo"}
            </p>
            <p className="text-caption text-wolf">JPEG, PNG, or WebP · Up to {maxMb} MB</p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            loading={processing}
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            Choose photo
          </Button>
        </div>
      )}

      {error ? (
        <Banner tone="error" role="alert">
          {error}
        </Banner>
      ) : null}
    </div>
  );
}
