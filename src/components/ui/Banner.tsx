import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import type { ReactNode } from "react";
import { HUE_STYLES } from "@/components/ui/hue-styles";
import type { TagColor } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";

export type BannerTone = "success" | "info" | "warning" | "error";

const TONE_TO_HUE: Record<BannerTone, TagColor> = {
  success: "leaf",
  info: "sky",
  warning: "sun",
  error: "tomato",
};

const TONE_ICONS = {
  success: CheckCircle2,
  info: Info,
  warning: AlertTriangle,
  error: AlertCircle,
} as const;

export interface BannerProps {
  tone?: BannerTone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  role?: "status" | "alert";
  className?: string;
}

/**
 * Tactile Kitchen callout banner using hue `tint` fill, 2 px hue `face` border, and `ink` icon (docs/04 §4.3).
 */
export function Banner({ tone = "info", title, children, action, role, className }: BannerProps) {
  const hue = HUE_STYLES[TONE_TO_HUE[tone]];
  const Icon = TONE_ICONS[tone];
  const resolvedRole = role ?? (tone === "error" ? "alert" : "status");

  return (
    <div
      role={resolvedRole}
      aria-live={resolvedRole === "alert" ? "assertive" : "polite"}
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 rounded-lg border-2 p-3.5 text-eel",
        hue.tintBg,
        hue.faceBorder,
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <Icon
          aria-hidden="true"
          className={cn("mt-0.5 size-5 shrink-0", hue.inkText)}
          strokeWidth={2.25}
        />
        <div className="min-w-0 flex-1 text-small">
          {title ? <p className="font-extrabold text-eel">{title}</p> : null}
          <div className={cn(title && "mt-0.5")}>{children}</div>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export { Banner as InlineBanner };
