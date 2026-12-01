"use client";

import { Check } from "lucide-react";
import { useRef, type KeyboardEvent } from "react";
import { HUE_STYLES } from "@/components/ui/hue-styles";
import { TAG_COLORS, type TagColor } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";

const COLOR_LABELS: Record<TagColor, string> = {
  leaf: "Leaf green",
  sky: "Sky blue",
  tomato: "Tomato red",
  sun: "Sun yellow",
  tangerine: "Tangerine orange",
  grape: "Grape purple",
  bubblegum: "Bubblegum pink",
  teal: "Teal mint",
};

export interface ColorSwatchPickerProps {
  value: TagColor;
  onChange: (color: TagColor) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * 8-hue tactile swatch selector for custom tags with accessible `on` checkmark contrast (docs/04 §5.0, §7.10).
 */
export function ColorSwatchPicker({
  value,
  onChange,
  ariaLabel = "Tag color",
  className,
}: ColorSwatchPickerProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      next = (index + 1) % TAG_COLORS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      next = (index - 1 + TAG_COLORS.length) % TAG_COLORS.length;
    } else {
      return;
    }
    const color = TAG_COLORS[next];
    if (color) {
      onChange(color);
      refs.current[next]?.focus();
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("grid grid-cols-4 gap-3 sm:grid-cols-8", className)}
    >
      {TAG_COLORS.map((color, index) => {
        const hue = HUE_STYLES[color];
        const selected = value === color;
        return (
          <button
            key={color}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={COLOR_LABELS[color]}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(color)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "mb-[3px] inline-flex size-11 items-center justify-center rounded-full border-2 transition-[transform,box-shadow] duration-instant ease-press focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 active:translate-y-[3px] active:shadow-none",
              hue.faceBg,
              hue.depthSmShadow,
              selected ? "border-eel ring-2 ring-sky-ink ring-offset-2" : "border-transparent",
            )}
          >
            {selected ? (
              <Check aria-hidden="true" className={cn("size-5", hue.onText)} strokeWidth={3} />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
