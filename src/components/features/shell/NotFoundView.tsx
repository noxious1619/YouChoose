"use client";

import { ArrowLeft, SearchX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { getButtonClassNames } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";

export interface NotFoundViewProps {
  title?: string;
  body?: string;
}

/**
 * Tactile 404 screen matching docs/07 #36 (`404 · Dish Not Found`) with custom Frying Pan BrandLogo
 * and strict leaf-on (#0F2E00) on leaf-face (#58CC02) contrast.
 */
export function NotFoundView({
  title = "Page not found",
  body = "This page or item may have been deleted, or the link is no longer valid.",
}: NotFoundViewProps) {
  const router = useRouter();

  return (
    <div className="flex min-h-dvh flex-col bg-polar text-eel">
      <header className="border-b-2 border-swan bg-snow px-4 py-3">
        <div className="mx-auto flex max-w-[1100px] items-center gap-3">
          <IconButton
            label="Go back"
            variant="secondary"
            shape="circle"
            onClick={() => router.back()}
          >
            <ArrowLeft aria-hidden="true" className="size-5" strokeWidth={2.25} />
          </IconButton>
          <Link
            href="/"
            className="inline-flex items-center rounded-lg focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
          >
            <BrandLogo variant="lockup" size="sm" />
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <EmptyState
          hue="tangerine"
          badge="404"
          icon={<SearchX aria-hidden="true" className="size-10" strokeWidth={2.25} />}
          title={title}
          titleAs="h1"
          body={body}
          action={
            <Link
              href="/dishes"
              className={getButtonClassNames({ variant: "primary", size: "lg", fullWidth: true })}
            >
              Back to Dishes
            </Link>
          }
          secondaryAction={
            <Link
              href="/plans"
              className={getButtonClassNames({ variant: "secondary", size: "lg", fullWidth: true })}
            >
              Go to Plans
            </Link>
          }
        />
      </main>
    </div>
  );
}
