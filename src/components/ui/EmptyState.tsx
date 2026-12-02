import type { ReactNode } from "react";
import { HUE_STYLES } from "@/components/ui/hue-styles";
import type { TagColor } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";

export interface EmptyStateProps {
  icon: ReactNode;
  hue?: TagColor;
  title: string;
  titleAs?: "h1" | "h2";
  body: string;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  badge?: string;
  className?: string;
}

/**
 * Centered empty/error/404 panel with 96 px pastel rounded-square tile and crisp 40 px icon
 * (zero mascots per docs/04 §4.8 and NN-10).
 */
export function EmptyState({
  icon,
  hue = "leaf",
  title,
  titleAs = "h2",
  body,
  action,
  secondaryAction,
  badge,
  className,
}: EmptyStateProps) {
  const hueStyle = HUE_STYLES[hue];
  const Heading = titleAs;

  return (
    <div
      className={cn(
        "mx-auto flex max-w-md flex-col items-center px-4 py-10 text-center",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "flex size-24 items-center justify-center rounded-xl border-2",
          hueStyle.tintBg,
          hueStyle.faceBorder,
          hueStyle.chipShadow,
          hueStyle.inkText,
        )}
      >
        {icon}
      </div>

      {badge ? (
        <span className="mt-5 inline-flex items-center rounded-full border-2 border-swan bg-polar px-3 py-0.5 text-caption text-wolf">
          {badge}
        </span>
      ) : null}

      <Heading
        className={cn("text-h2 font-extrabold text-eel text-balance", badge ? "mt-3" : "mt-5")}
      >
        {title}
      </Heading>
      <p className="mt-2 max-w-sm text-body text-wolf">{body}</p>

      {action || secondaryAction ? (
        <div className="mt-6 flex w-full max-w-xs flex-col gap-3">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}
