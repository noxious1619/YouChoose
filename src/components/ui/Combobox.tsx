"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { cn } from "@/lib/utils/cn";

export interface ComboboxOption {
  id: string;
  label: string;
  secondary?: string;
}

export interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  options: readonly ComboboxOption[];
  onSelectOption: (option: ComboboxOption) => void;
  placeholder?: string;
  label?: string;
  error?: string;
  ariaDescribedBy?: string;
  disabled?: boolean;
  onKeyDownEnterEmpty?: () => void;
  renderPrefixMatch?: (label: string, query: string) => ReactNode;
  inputRef?: Ref<HTMLInputElement>;
  className?: string;
}

function defaultRenderMatch(label: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return label;
  const idx = label.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return label;
  return (
    <>
      {label.slice(0, idx)}
      <strong className="font-black text-eel">{label.slice(idx, idx + q.length)}</strong>
      {label.slice(idx + q.length)}
    </>
  );
}

/**
 * Keyboard-accessible autocomplete combobox with `role="combobox"` + `listbox`
 * and 44 px dropdown options (docs/04 §4.5, AC-ING-01).
 */
export function Combobox({
  value,
  onChange,
  options,
  onSelectOption,
  placeholder,
  label,
  error,
  ariaDescribedBy,
  disabled,
  onKeyDownEnterEmpty,
  renderPrefixMatch = defaultRenderMatch,
  inputRef,
  className,
}: ComboboxProps) {
  const inputId = useId();
  const listboxId = `${inputId}-listbox`;
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const visibleOptions = options.slice(0, 8);
  const isExpanded = open && visibleOptions.length > 0;
  const clampedActive = activeIndex >= 0 && activeIndex < visibleOptions.length ? activeIndex : -1;

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      if (visibleOptions.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev + 1 >= visibleOptions.length ? 0 : prev + 1));
      return;
    }

    if (event.key === "ArrowUp") {
      if (visibleOptions.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev <= 0 ? visibleOptions.length - 1 : prev - 1));
      return;
    }

    if (event.key === "Escape") {
      if (isExpanded) {
        event.preventDefault();
        setOpen(false);
        setActiveIndex(-1);
      }
      return;
    }

    if (event.key === "Enter") {
      if (isExpanded && clampedActive >= 0) {
        const selected = visibleOptions[clampedActive];
        if (selected) {
          event.preventDefault();
          onSelectOption(selected);
          setOpen(false);
          setActiveIndex(-1);
          return;
        }
      }
      if (onKeyDownEnterEmpty) {
        event.preventDefault();
        setOpen(false);
        onKeyDownEnterEmpty();
      }
    }
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full", className)}
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget)) {
          setOpen(false);
          setActiveIndex(-1);
        }
      }}
    >
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 block text-small font-bold text-eel">
          {label}
        </label>
      ) : null}

      <input
        ref={inputRef}
        id={inputId}
        type="text"
        role="combobox"
        aria-expanded={isExpanded}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={
          isExpanded && clampedActive >= 0 ? `${listboxId}-opt-${clampedActive}` : undefined
        }
        aria-invalid={error ? true : undefined}
        aria-describedby={ariaDescribedBy}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          "h-12 w-full rounded-input border-2 bg-polar px-3.5 text-body text-eel placeholder:text-wolf transition-[border-color,box-shadow] duration-instant focus:outline-none",
          error
            ? "border-tomato-ink focus:border-tomato-ink focus:shadow-[0_0_0_3px_var(--color-tomato-tint)]"
            : "border-line-strong focus:border-sky-ink focus:shadow-[0_0_0_3px_var(--color-sky-tint)]",
        )}
      />

      {isExpanded ? (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute right-0 left-0 z-30 mt-1.5 max-h-72 overflow-y-auto rounded-lg border-2 border-swan bg-snow p-1.5 shadow-card"
        >
          {visibleOptions.map((option, index) => {
            const isActive = index === clampedActive;
            return (
              <li
                key={option.id}
                id={`${listboxId}-opt-${index}`}
                role="option"
                aria-selected={isActive}
                onMouseDown={(event) => {
                  event.preventDefault();
                  onSelectOption(option);
                  setOpen(false);
                  setActiveIndex(-1);
                }}
                onMouseEnter={() => setActiveIndex(index)}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md px-3 text-body text-eel transition-colors duration-instant",
                  isActive ? "bg-leaf-tint text-leaf-ink" : "hover:bg-polar",
                )}
              >
                <span className="truncate">{renderPrefixMatch(option.label, value)}</span>
                {option.secondary ? (
                  <span className="shrink-0 text-caption text-wolf">{option.secondary}</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
