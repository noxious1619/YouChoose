"use client";

import { ErrorBoundaryView } from "@/components/features/shell/ErrorBoundaryView";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorBoundaryView reset={reset} />;
}
