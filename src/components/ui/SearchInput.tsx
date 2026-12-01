"use client";

import { Search, X } from "lucide-react";
import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  value: string;
  onValueChange: (value: string) => void;
  onClear?: () => void;
}

/**
 * Pill search input with leading icon and ≥ 44 px clear button (docs/04 §4.5).
 */
export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  {
    value,
    onValueChange,
    onClear,
    placeholder = "Search dishes or ingredients",
    className,
    ...rest
  },
  ref,
) {
  return (
    <div className="relative flex w-full items-center">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-4 size-5 text-wolf"
        strokeWidth={2.25}
      />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        placeholder={placeholder}
        className={cn(
          "h-12 w-full rounded-full border-2 border-line-strong bg-polar pr-12 pl-11 text-body text-eel placeholder:text-wolf transition-[border-color,box-shadow] duration-instant focus:border-sky-ink focus:shadow-[0_0_0_3px_var(--color-sky-tint)] focus:outline-none [&::-webkit-search-cancel-button]:hidden",
          className,
        )}
        {...rest}
      />
      {value.length > 0 ? (
        <button
          type="button"
          onClick={() => {
            onValueChange("");
            onClear?.();
          }}
          aria-label="Clear search"
          className="absolute right-0.5 inline-flex size-11 items-center justify-center rounded-full text-wolf hover:text-eel focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
        >
          <X aria-hidden="true" className="size-5" strokeWidth={2.25} />
        </button>
      ) : null}
    </div>
  );
});
