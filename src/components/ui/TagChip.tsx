import type { ReactNode } from "react";
import { HUE_STYLES } from "@/components/ui/hue-styles";
import type { TagColor } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";

export interface TagChipProps {
  color: TagColor | null;
  children: ReactNode;
  leadingDot?: boolean;
  className?: string;
}

/**
 * Display-only 24 px pill tag chip with hue `tint` fill and readable `ink` text (docs/04 §4.4).
 * Pass `color={null}` when a plan slot's custom tag was deleted (muted fallback per NN-12).
 */
export function TagChip({ color, children, leadingDot = false, className }: TagChipProps) {
  const hue = color ? HUE_STYLES[color] : null;

  return (
    <span
      className={cn(
        "inline-flex h-6 max-w-full items-center gap-1.5 rounded-full px-2.5 text-caption whitespace-nowrap",
        hue ? cn(hue.tintBg, hue.inkText) : "bg-polar text-wolf",
        className,
      )}
    >
      {leadingDot ? (
        <span
          aria-hidden="true"
          className={cn("size-2 shrink-0 rounded-full", hue ? hue.faceBg : "bg-hare")}
        />
      ) : null}
      <span className="truncate">{children}</span>
    </span>
  );
}
