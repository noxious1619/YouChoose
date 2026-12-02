import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/utils/cn";

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: "secondary" | "primary" | "ghost";
  shape?: "square" | "circle";
  loading?: boolean;
  children: ReactNode;
}

export interface IconButtonStyleOptions {
  variant?: "secondary" | "primary" | "ghost";
  shape?: "square" | "circle";
  disabled?: boolean;
  className?: string;
}

/**
 * Computes accessible ≥ 44×44 px icon-button classes so `<Link>` back buttons share
 * tactile 3D styling without nesting `<button>` inside `<a>`.
 */
export function getIconButtonClassNames({
  variant = "secondary",
  shape = "square",
  disabled = false,
  className,
}: IconButtonStyleOptions = {}): string {
  const isGhost = variant === "ghost";

  return cn(
    "inline-flex size-11 shrink-0 select-none items-center justify-center transition-[transform,box-shadow,filter,background-color] duration-instant ease-press focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 disabled:cursor-not-allowed",
    shape === "circle" ? "rounded-full" : "rounded-input",
    variant === "secondary" &&
      !disabled &&
      "mb-[3px] border-2 border-swan bg-snow text-eel shadow-depth-secondary-sm hover:border-disabled-depth active:translate-y-[3px] active:shadow-none",
    variant === "primary" &&
      !disabled &&
      "mb-[4px] border-2 border-leaf-depth bg-leaf-face text-leaf-on shadow-depth-leaf hover:brightness-[1.04] active:translate-y-[4px] active:shadow-none",
    variant === "ghost" && !disabled && "bg-transparent text-eel hover:bg-polar",
    disabled &&
      !isGhost &&
      "mb-[3px] border-2 border-disabled-depth bg-disabled-face text-hare shadow-depth-secondary-sm",
    disabled && isGhost && "bg-transparent text-hare",
    className,
  );
}

/**
 * Accessible ≥ 44×44 px icon-only button with tactile 3D depth on primary/secondary variants (docs/04 §4.2, §10).
 */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    label,
    variant = "secondary",
    shape = "square",
    loading = false,
    disabled = false,
    type = "button",
    className,
    children,
    onClick,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      disabled={disabled}
      aria-busy={loading || undefined}
      onClick={loading ? undefined : onClick}
      className={getIconButtonClassNames({ variant, shape, disabled, className })}
      {...rest}
    >
      {loading ? <Spinner size="sm" label={label} /> : children}
    </button>
  );
});
