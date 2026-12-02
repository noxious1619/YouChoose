"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
  fullWidth?: boolean;
  className?: string;
}

/**
 * Tactile `role="radiogroup"` segmented control with keyboard arrow navigation
 * and raised leaf-green active pill (docs/04 §4.6, §10).
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
  fullWidth = true,
  className,
}: SegmentedControlProps<T>) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      nextIndex = (currentIndex + 1) % options.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      nextIndex = (currentIndex - 1 + options.length) % options.length;
    } else {
      return;
    }

    const nextOption = options[nextIndex];
    if (nextOption && !nextOption.disabled) {
      onChange(nextOption.value);
      buttonRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-grid grid-flow-col auto-cols-fr items-center gap-1 rounded-lg border-2 border-swan bg-polar p-1",
        fullWidth && "w-full",
        className,
      )}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "inline-flex select-none items-center justify-center rounded-md px-2.5 font-extrabold transition-[transform,background-color,box-shadow,color] duration-fast ease-bounce focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:text-hare",
              size === "sm" ? "min-h-11 min-w-11 text-small" : "h-12 min-w-14 text-button",
              selected
                ? "mb-[3px] border-2 border-leaf-depth bg-leaf-face text-leaf-on shadow-depth-leaf-sm"
                : "mb-[3px] border-2 border-transparent bg-transparent text-eel hover:bg-snow/70",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
