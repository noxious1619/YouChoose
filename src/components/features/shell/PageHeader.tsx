import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { getIconButtonClassNames } from "@/components/ui/IconButton";
import { cn } from "@/lib/utils/cn";

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  countBadge?: number | string;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
  className?: string;
}

/**
 * Page header matching docs/04 §5.2: h1 title, optional count badge, optional back navigation,
 * and right-aligned primary actions.
 */
export function PageHeader({
  title,
  subtitle,
  countBadge,
  backHref,
  backLabel = "Back",
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn("mb-6 flex flex-wrap items-center justify-between gap-3", className)}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {backHref ? (
          <Link
            href={backHref}
            aria-label={backLabel}
            title={backLabel}
            className={getIconButtonClassNames({
              variant: "secondary",
              shape: "circle",
              className: "shrink-0",
            })}
          >
            <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={2.25} />
          </Link>
        ) : null}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[1.5rem] leading-[2rem] font-extrabold text-eel text-balance md:text-h1">
              {title}
            </h1>
            {countBadge !== undefined ? (
              <span className="inline-flex h-7 items-center rounded-full border-2 border-swan bg-polar px-2.5 text-small font-extrabold tabular-nums text-wolf">
                {countBadge}
              </span>
            ) : null}
          </div>
          {subtitle ? <p className="mt-0.5 text-small text-wolf">{subtitle}</p> : null}
        </div>
      </div>

      {actions ? <div className="flex shrink-0 items-center gap-2.5">{actions}</div> : null}
    </header>
  );
}
