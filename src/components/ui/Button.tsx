import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/utils/cn";

export type ButtonVariant = "primary" | "accent" | "secondary" | "danger" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const BASE_CLASSES =
  "relative inline-flex select-none items-center justify-center gap-2 rounded-lg font-extrabold transition-[transform,box-shadow,filter,background-color] duration-instant ease-press focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 disabled:cursor-not-allowed";

// NN / 04 §2 & §4.2: Leaf primary buttons always use dark leaf-on (#0F2E00), never white text.
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-leaf-face text-leaf-on border-2 border-leaf-depth hover:brightness-[1.04] active:brightness-100",
  accent:
    "bg-sky-face text-sky-on border-2 border-sky-depth hover:brightness-[1.04] active:brightness-100",
  secondary: "bg-snow text-sky-ink border-2 border-swan hover:border-disabled-depth",
  danger:
    "bg-danger-face text-snow border-2 border-danger-depth hover:brightness-[1.04] active:brightness-100",
  ghost: "bg-transparent text-sky-ink border-2 border-transparent hover:bg-polar active:bg-swan/50",
};

const DEPTH_REST_CLASSES: Record<Exclude<ButtonVariant, "ghost">, Record<ButtonSize, string>> = {
  primary: {
    sm: "shadow-depth-leaf-sm mb-[3px] active:translate-y-[3px] active:shadow-none",
    md: "shadow-depth-leaf mb-[4px] active:translate-y-[4px] active:shadow-none",
    lg: "shadow-depth-leaf mb-[4px] active:translate-y-[4px] active:shadow-none",
  },
  accent: {
    sm: "shadow-depth-sky-sm mb-[3px] active:translate-y-[3px] active:shadow-none",
    md: "shadow-depth-sky mb-[4px] active:translate-y-[4px] active:shadow-none",
    lg: "shadow-depth-sky mb-[4px] active:translate-y-[4px] active:shadow-none",
  },
  secondary: {
    sm: "shadow-depth-secondary-sm mb-[3px] active:translate-y-[3px] active:shadow-none",
    md: "shadow-depth-secondary mb-[4px] active:translate-y-[4px] active:shadow-none",
    lg: "shadow-depth-secondary mb-[4px] active:translate-y-[4px] active:shadow-none",
  },
  danger: {
    sm: "shadow-depth-danger-sm mb-[3px] active:translate-y-[3px] active:shadow-none",
    md: "shadow-depth-danger mb-[4px] active:translate-y-[4px] active:shadow-none",
    lg: "shadow-depth-danger mb-[4px] active:translate-y-[4px] active:shadow-none",
  },
};

const DISABLED_3D_CLASSES: Record<ButtonSize, string> = {
  sm: "bg-disabled-face text-hare border-disabled-depth shadow-depth-secondary-sm mb-[3px] hover:brightness-100 active:translate-y-0",
  md: "bg-disabled-face text-hare border-disabled-depth shadow-depth-secondary mb-[4px] hover:brightness-100 active:translate-y-0",
  lg: "bg-disabled-face text-hare border-disabled-depth shadow-depth-secondary mb-[4px] hover:brightness-100 active:translate-y-0",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-11 px-4 py-2 text-button",
  md: "h-12 px-5 text-button",
  lg: "h-14 px-7 text-button-lg",
};

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * Computes tactile 3D button classes so navigation links (`<Link>`) match `<Button>` styling cleanly.
 */
export function getButtonClassNames({
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  disabled = false,
  className,
}: ButtonStyleOptions = {}): string {
  const isDisabled = disabled || loading;
  const isGhost = variant === "ghost";

  return cn(
    BASE_CLASSES,
    SIZE_CLASSES[size],
    fullWidth && "w-full",
    isDisabled && !loading && isGhost && "text-hare hover:bg-transparent active:bg-transparent",
    !isDisabled && VARIANT_CLASSES[variant],
    !isDisabled && !isGhost && DEPTH_REST_CLASSES[variant][size],
    disabled && !loading && !isGhost && DISABLED_3D_CLASSES[size],
    loading &&
      !isGhost &&
      cn(
        VARIANT_CLASSES[variant],
        size === "sm" ? "shadow-depth-secondary-sm mb-[3px]" : "shadow-depth-secondary mb-[4px]",
        variant === "primary" && "shadow-depth-leaf",
        variant === "accent" && "shadow-depth-sky",
        variant === "danger" && "shadow-depth-danger",
        "cursor-wait hover:brightness-100 active:translate-y-0",
      ),
    size === "sm" && "min-h-11",
    className,
  );
}

/**
 * Tactile Kitchen 3D button with zero-blur hard underside shadow and press physics (docs/04 §4.2).
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    fullWidth = false,
    disabled = false,
    leftIcon,
    rightIcon,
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
      disabled={disabled}
      aria-busy={loading || undefined}
      onClick={loading ? undefined : onClick}
      className={getButtonClassNames({
        variant,
        size,
        loading,
        fullWidth,
        disabled,
        className,
      })}
      {...rest}
    >
      <span className={cn("inline-flex items-center justify-center gap-2", loading && "invisible")}>
        {leftIcon ? <span className="shrink-0">{leftIcon}</span> : null}
        <span>{children}</span>
        {rightIcon ? <span className="shrink-0">{rightIcon}</span> : null}
      </span>
      {loading ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner size="md" label="Loading" />
        </span>
      ) : null}
    </button>
  );
});
