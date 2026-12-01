import { cn } from "@/lib/utils/cn";

export interface SkeletonProps {
  className?: string;
}

/**
 * Tactile loading block matching final card/text geometry without entrance clutter (docs/04 §4.8).
 */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-lg bg-polar motion-reduce:animate-none", className)}
    />
  );
}
