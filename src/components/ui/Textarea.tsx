import { AlertCircle } from "lucide-react";
import { forwardRef, useId, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
  currentLength?: number;
  counterThresholdRatio?: number;
}

/**
 * Multi-line plain-text input matching docs/04 §4.5 tokens with optional 90% length counter.
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  {
    id,
    label,
    helperText,
    error,
    maxLength,
    currentLength,
    counterThresholdRatio = 0.9,
    className,
    "aria-describedby": ariaDescribedByProp,
    ...rest
  },
  ref,
) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const helperId = `${textareaId}-helper`;
  const errorId = `${textareaId}-error`;

  const showCounter =
    maxLength !== undefined &&
    currentLength !== undefined &&
    currentLength >= Math.floor(maxLength * counterThresholdRatio);
  const overLimit =
    maxLength !== undefined && currentLength !== undefined && currentLength > maxLength;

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
        <label htmlFor={textareaId} className="block text-small font-bold text-eel">
          {label}
        </label>
      ) : null}

      <textarea
        ref={ref}
        id={textareaId}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy.length > 0 ? describedBy : undefined}
        className={cn(
          "min-h-[120px] w-full rounded-input border-2 bg-polar px-3.5 py-3 text-body text-eel placeholder:text-wolf transition-[border-color,box-shadow,background-color] duration-instant focus:outline-none disabled:cursor-not-allowed disabled:bg-disabled-face disabled:text-wolf",
          error
            ? "border-tomato-ink focus:border-tomato-ink focus:shadow-[0_0_0_3px_var(--color-tomato-tint)]"
            : "border-line-strong focus:border-sky-ink focus:shadow-[0_0_0_3px_var(--color-sky-tint)]",
          className,
        )}
        {...rest}
      />

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          {error ? (
            <p
              id={errorId}
              role="alert"
              className="flex items-start gap-1.5 text-small font-semibold text-tomato-ink"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
                strokeWidth={2.25}
              />
              <span>{error}</span>
            </p>
          ) : null}
          {helperText ? (
            <p id={helperId} className="text-small text-wolf">
              {helperText}
            </p>
          ) : null}
        </div>
        {showCounter ? (
          <span
            className={cn(
              "shrink-0 tabular-nums text-caption",
              overLimit ? "text-tomato-ink" : "text-wolf",
            )}
          >
            {currentLength} / {maxLength}
          </span>
        ) : null}
      </div>
    </div>
  );
});
