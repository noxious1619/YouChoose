"use client";

import * as RadixCheckbox from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: ReactNode;
  trailing?: ReactNode;
  disabled?: boolean;
  strikeWhenChecked?: boolean;
  ariaLabel?: string;
  className?: string;
}

/**
 * Tactile 28×28 Checkbox with leaf-on (#0F2E00) check icon and ≥ 56 px full-row hit target (docs/04 §4.7).
 */
export function Checkbox({
  checked,
  onCheckedChange,
  label,
  trailing,
  disabled = false,
  strikeWhenChecked = true,
  ariaLabel,
  className,
}: CheckboxProps) {
  const id = useId();

  const control = (
    <RadixCheckbox.Root
      id={id}
      checked={checked}
      disabled={disabled}
      aria-label={!label ? ariaLabel : undefined}
      onCheckedChange={(state) => onCheckedChange(state === true)}
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-sm border-2 transition-[transform,background-color,border-color,box-shadow] duration-fast ease-bounce focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 disabled:cursor-not-allowed",
        checked
          ? "border-leaf-depth bg-leaf-face text-leaf-on shadow-chip-leaf"
          : "border-line-strong bg-snow hover:border-eel",
      )}
    >
      <RadixCheckbox.Indicator className="inline-flex items-center justify-center text-leaf-on">
        <Check aria-hidden="true" className="size-4.5" strokeWidth={3} />
      </RadixCheckbox.Indicator>
    </RadixCheckbox.Root>
  );

  if (!label) {
    return control;
  }

  return (
    <label
      htmlFor={id}
      className={cn(
        "flex min-h-14 w-full cursor-pointer select-none items-center justify-between gap-3 rounded-lg px-3 py-2 transition-colors duration-instant hover:bg-polar",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-3.5">
        {control}
        <span
          className={cn(
            "min-w-0 flex-1 text-body font-bold transition-colors duration-fast",
            checked && strikeWhenChecked ? "text-wolf line-through" : "text-eel",
          )}
        >
          {label}
        </span>
      </span>
      {trailing ? (
        <span
          className={cn(
            "shrink-0 tabular-nums text-body font-bold",
            checked ? "text-wolf line-through" : "text-eel",
          )}
        >
          {trailing}
        </span>
      ) : null}
    </label>
  );
}
