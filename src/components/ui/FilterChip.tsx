"use client";

import { Check } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { HUE_STYLES } from "@/components/ui/hue-styles";
import type { TagColor } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";

export interface FilterChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  color?: TagColor;
  selected?: boolean;
  children: ReactNode;
}

/**
 * Interactive tactile pill filter chip with 44 px minimum touch target (docs/04 §4.4, §10).
 */
export function FilterChip({
  color = "leaf",
  selected = false,
  children,
  className,
  type = "button",
  ...rest
}: FilterChipProps) {
  const hue = HUE_STYLES[color];

  return (
    <span className="inline-flex min-h-11 items-center py-1">
      <button
        type={type}
        aria-pressed={selected}
        className={cn(
          "mb-[2px] inline-flex h-9 shrink-0 select-none items-center gap-1.5 rounded-full px-3.5 text-small font-bold whitespace-nowrap transition-[transform,box-shadow,background-color,border-color] duration-instant ease-press focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 active:translate-y-[2px] active:shadow-none",
          selected
            ? cn("border-2", hue.tintBg, hue.faceBorder, hue.chipShadow, hue.inkText)
            : "border-2 border-swan bg-snow text-eel shadow-chip-swan hover:border-disabled-depth",
          className,
        )}
        {...rest}
      >
        {selected ? (
          <Check aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.5} />
        ) : null}
        <span>{children}</span>
      </button>
    </span>
  );
}
