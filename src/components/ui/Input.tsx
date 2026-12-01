"use client";

import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  labelSuffix?: ReactNode;
  helperText?: string;
  error?: string;
  leftAdornment?: ReactNode;
  rightAdornment?: ReactNode;
  showPasswordToggle?: boolean;
}

/**
 * Tactile Kitchen 48 px input with 2 px `line-strong` border, focus sky ring,
 * optional password visibility toggle, and accessible `aria-describedby` error wiring (docs/04 §4.5).
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    id,
    label,
    labelSuffix,
    helperText,
    error,
    leftAdornment,
    rightAdornment,
    showPasswordToggle = false,
    type = "text",
    className,
    disabled,
    "aria-describedby": ariaDescribedByProp,
    ...rest
  },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = `${inputId}-helper`;
  const errorId = `${inputId}-error`;
  const [revealed, setRevealed] = useState(false);

  const effectiveType =
    showPasswordToggle && type === "password" ? (revealed ? "text" : "password") : type;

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
        <label htmlFor={inputId} className="block text-small font-bold text-eel">
          <span>{label}</span>
          {labelSuffix ? <span className="ml-1 font-semibold text-wolf">{labelSuffix}</span> : null}
        </label>
      ) : null}

      <div className="relative flex items-center">
        {leftAdornment ? (
          <span className="pointer-events-none absolute left-3.5 inline-flex items-center text-wolf">
            {leftAdornment}
          </span>
        ) : null}

        <input
          ref={ref}
          id={inputId}
          type={effectiveType}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy.length > 0 ? describedBy : undefined}
          className={cn(
            "h-12 w-full rounded-input border-2 bg-polar px-3.5 text-body text-eel placeholder:text-wolf transition-[border-color,box-shadow,background-color] duration-instant focus:outline-none disabled:cursor-not-allowed disabled:bg-disabled-face disabled:text-wolf",
            error
              ? "border-tomato-ink focus:border-tomato-ink focus:shadow-[0_0_0_3px_var(--color-tomato-tint)]"
              : "border-line-strong focus:border-sky-ink focus:shadow-[0_0_0_3px_var(--color-sky-tint)]",
            Boolean(leftAdornment) && "pl-11",
            (Boolean(rightAdornment) || showPasswordToggle) && "pr-12",
            className,
          )}
          {...rest}
        />

        {showPasswordToggle ? (
          <button
            type="button"
            onClick={() => setRevealed((prev) => !prev)}
            aria-label={revealed ? "Hide password" : "Show password"}
            className="absolute right-0.5 inline-flex size-11 items-center justify-center rounded-input text-wolf hover:text-eel focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
          >
            {revealed ? (
              <EyeOff aria-hidden="true" className="size-5" strokeWidth={2.25} />
            ) : (
              <Eye aria-hidden="true" className="size-5" strokeWidth={2.25} />
            )}
          </button>
        ) : rightAdornment ? (
          <span className="absolute right-3 inline-flex items-center text-wolf">
            {rightAdornment}
          </span>
        ) : null}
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
