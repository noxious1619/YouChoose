import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export type CardVariant = "default" | "pressable" | "tinted";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: "none" | "sm" | "md" | "lg";
}

const PADDING_CLASSES = {
  none: "",
  sm: "p-3",
  md: "p-4 md:p-5",
  lg: "p-5 md:p-6",
} as const;

/**
 * Chunky 2 px rounded surface with hard 4 px `swan` underside depth (docs/04 §4.3).
 */
export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { variant = "default", padding = "md", className, ...rest },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        "rounded-xl",
        PADDING_CLASSES[padding],
        variant === "default" && "mb-[4px] border-2 border-swan bg-snow shadow-card",
        variant === "pressable" &&
          "mb-[4px] border-2 border-swan bg-snow shadow-card transition-[transform,box-shadow,border-color] duration-instant ease-press hover:border-disabled-depth active:translate-y-[2px] active:shadow-card-pressed",
        variant === "tinted" && "border-2 border-swan bg-polar",
        className,
      )}
      {...rest}
    />
  );
});
