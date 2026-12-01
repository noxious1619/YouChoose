"use client";

import * as RadixSwitch from "@radix-ui/react-switch";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: ReactNode;
  description?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

/**
 * Tactile pill switch using Radix Switch with ≥ 44 px hit wrapper (docs/04 §5.0).
 */
export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  ariaLabel,
  className,
}: SwitchProps) {
  const id = useId();

  const toggle = (
    <RadixSwitch.Root
      id={id}
      checked={checked}
      disabled={disabled}
      aria-label={!label ? ariaLabel : undefined}
      onCheckedChange={onCheckedChange}
      className={cn(
        "relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-2 p-0.5 transition-colors duration-fast focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
        checked ? "border-leaf-depth bg-leaf-face" : "border-line-strong bg-swan",
      )}
    >
      <RadixSwitch.Thumb
        className={cn(
          "block size-6 rounded-full border-2 border-swan bg-snow shadow-chip-swan transition-transform duration-fast ease-bounce",
          checked ? "translate-x-6 border-leaf-depth" : "translate-x-0",
        )}
      />
    </RadixSwitch.Root>
  );

  if (!label) {
    return <span className={cn("inline-flex min-h-11 items-center", className)}>{toggle}</span>;
  }

  return (
    <label
      htmlFor={id}
      className={cn(
        "flex min-h-11 cursor-pointer select-none items-center justify-between gap-4",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-body font-bold text-eel">{label}</span>
        {description ? <span className="block text-small text-wolf">{description}</span> : null}
      </span>
      {toggle}
    </label>
  );
}
