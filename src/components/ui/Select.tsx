import { AlertCircle, ChevronDown } from "lucide-react";
import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

/**
 * Tactile 48 px select field styled consistently with Input (docs/04 §4.5).
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    id,
    label,
    helperText,
    error,
    className,
    children,
    "aria-describedby": ariaDescribedByProp,
    ...rest
  },
  ref,
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const helperId = `${selectId}-helper`;
  const errorId = `${selectId}-error`;

  const describedBy = [
    ariaDescribedByProp,
    helperText ? helperId : undefined,
    error ? errorId : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="w-full space-y-1.5">
      {label ? (
        <label htmlFor={selectId} className="block text-small font-bold text-eel">
          {label}
        </label>
      ) : null}

      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy.length > 0 ? describedBy : undefined}
          className={cn(
            "h-12 w-full appearance-none rounded-input border-2 bg-polar pr-10 pl-3.5 text-body text-eel transition-[border-color,box-shadow] duration-instant focus:outline-none disabled:cursor-not-allowed disabled:bg-disabled-face disabled:text-wolf",
            error
              ? "border-tomato-ink focus:border-tomato-ink focus:shadow-[0_0_0_3px_var(--color-tomato-tint)]"
              : "border-line-strong focus:border-sky-ink focus:shadow-[0_0_0_3px_var(--color-sky-tint)]",
            className,
          )}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-wolf"
          strokeWidth={2.25}
        />
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1.5 text-small font-semibold text-tomato-ink"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2.25} />
          <span>{error}</span>
        </p>
      ) : null}

      {helperText ? (
        <p id={helperId} className="text-small text-wolf">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});
