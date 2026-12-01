"use client";

import { ErrorBoundaryView } from "@/components/features/shell/ErrorBoundaryView";

export default function AppSectionError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorBoundaryView reset={reset} />;
}
