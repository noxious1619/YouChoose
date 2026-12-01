import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";

export interface BrandLogoProps {
  variant?: "lockup" | "mark";
  size?: "sm" | "md" | "lg";
  layout?: "horizontal" | "stacked";
  className?: string;
}

const SIZE_CONFIG = {
  sm: {
    mark: "size-8",
    wordmark: "text-h3 font-black tracking-tight",
    gap: "gap-2",
  },
  md: {
    mark: "size-10",
    wordmark: "text-h2 font-black tracking-tight",
    gap: "gap-2.5",
  },
  lg: {
    mark: "size-14",
    wordmark: "text-display font-black tracking-tight",
    gap: "gap-3",
  },
} as const;

/**
 * Custom brand mark and wordmark sourced strictly from `public/brand/youchoose-mark.svg`
 * (integrated from the separate logo export inside `media/`) and `APP_NAME` (`src/lib/constants.ts`).
 */
export function BrandLogo({
  variant = "lockup",
  size = "md",
  layout = "horizontal",
  className,
}: BrandLogoProps) {
  const cfg = SIZE_CONFIG[size];

  if (variant === "mark") {
    return (
      <span className={cn("inline-flex shrink-0 items-center justify-center", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/youchoose-mark.svg"
          alt={APP_NAME}
          width={64}
          height={64}
          className={cn(cfg.mark, "block select-none")}
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center",
        layout === "stacked" ? "flex-col text-center" : "flex-row",
        cfg.gap,
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/youchoose-mark.svg"
        alt=""
        aria-hidden="true"
        width={64}
        height={64}
        className={cn(cfg.mark, "block shrink-0 select-none")}
      />
      <span className={cn("leading-none text-leaf-ink", cfg.wordmark)}>{APP_NAME}</span>
    </span>
  );
}
