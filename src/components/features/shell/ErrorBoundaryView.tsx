"use client";

import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

/**
 * Shared client error boundary UI matching docs/04 §9.5 and docs/05 §7.2.
 */
export function ErrorBoundaryView({ reset }: { reset: () => void }) {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center px-4 py-12">
      <EmptyState
        hue="tomato"
        icon={<WifiOff aria-hidden="true" className="size-10" strokeWidth={2.25} />}
        title="Couldn't load this"
        titleAs="h1"
        body="Check your connection and try again."
        action={
          <Button variant="primary" size="lg" fullWidth onClick={reset}>
            Try again
          </Button>
        }
      />
    </div>
  );
}
