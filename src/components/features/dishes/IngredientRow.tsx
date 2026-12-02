"use client";

import { AlertCircle, Trash2 } from "lucide-react";
import { useId, useMemo, type Ref } from "react";
import { Combobox, type ComboboxOption } from "@/components/ui/Combobox";
import { IconButton } from "@/components/ui/IconButton";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { IngredientUnit } from "@/lib/constants";
import { suggestIngredients } from "@/lib/domain/search";
import type { IngredientSuggestionDTO } from "@/types/api";

export interface IngredientDraftRow {
  key: string;
  name: string;
  quantity: string;
  unit: IngredientUnit;
  unitTouched: boolean;
}

const UNIT_OPTIONS = [
  { value: "g", label: "g" },
  { value: "ml", label: "ml" },
  { value: "pcs", label: "pcs" },
  { value: "pinch", label: "pinch" },
] as const;

export interface IngredientRowProps {
  index: number;
  row: IngredientDraftRow;
  allSuggestions: readonly IngredientSuggestionDTO[];
  nameError?: string;
  quantityError?: string;
  canRemove: boolean;
  disabled?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  onChange: (next: IngredientDraftRow) => void;
  onRemove: () => void;
  onEnterAppend: () => void;
}

/**
 * Editable dish ingredient row with Combobox autocomplete, quantity field (replaced by
 * `"a pinch"` when unit is `pinch`), and `g · ml · pcs · pinch` switcher (docs/04 §5.5, `NN-04`).
 */
export function IngredientRow({
  index,
  row,
  allSuggestions,
  nameError,
  quantityError,
  canRemove,
  disabled = false,
  inputRef,
  onChange,
  onRemove,
  onEnterAppend,
}: IngredientRowProps) {
  const nameErrorId = useId();
  const matchedSuggestions = useMemo(
    () => suggestIngredients(allSuggestions, row.name, 8),
    [allSuggestions, row.name],
  );

  const comboboxOptions: ComboboxOption[] = useMemo(
    () =>
      matchedSuggestions.map((item) => ({
        id: item.nameNormalized,
        label: item.name,
        secondary: item.mostUsedUnit,
      })),
    [matchedSuggestions],
  );

  function handleSelectOption(option: ComboboxOption) {
    const chosen = matchedSuggestions.find((item) => item.nameNormalized === option.id);
    onChange({
      ...row,
      name: option.label,
      unit: !row.unitTouched && chosen ? chosen.mostUsedUnit : row.unit,
    });
  }

  return (
    <div className="rounded-xl border-2 border-swan bg-polar/60 p-3">
      <div className="flex flex-col gap-2.5 md:grid md:grid-cols-[minmax(0,1fr)_7.25rem_auto_auto] md:items-start md:gap-2.5">
        <div className="flex items-start gap-2 md:contents">
          <div className="min-w-0 flex-1 space-y-1">
            <Combobox
              inputRef={inputRef}
              value={row.name}
              onChange={(nextName) => onChange({ ...row, name: nextName })}
              options={comboboxOptions}
              onSelectOption={handleSelectOption}
              onKeyDownEnterEmpty={onEnterAppend}
              placeholder={`Ingredient ${index + 1} (e.g. Paneer)`}
              error={nameError}
              ariaDescribedBy={nameError ? nameErrorId : undefined}
              disabled={disabled}
            />
            {nameError ? (
              <p
                id={nameErrorId}
                role="alert"
                className="flex items-start gap-1.5 text-small font-semibold text-tomato-ink"
              >
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0"
                  strokeWidth={2.25}
                />
                <span>{nameError}</span>
              </p>
            ) : null}
          </div>

          <div className="shrink-0 md:order-4">
            <IconButton
              label={`Remove ingredient ${index + 1}`}
              variant="ghost"
              disabled={disabled || !canRemove}
              onClick={onRemove}
            >
              <Trash2 aria-hidden="true" className="size-4 text-wolf" strokeWidth={2.25} />
            </IconButton>
          </div>
        </div>

        <div className="flex items-start gap-2 md:contents">
          <div className="w-28 shrink-0 md:order-2 md:w-full">
            {row.unit === "pinch" ? (
              <div
                aria-label={`Quantity for ingredient ${index + 1}: a pinch`}
                className="flex h-12 items-center justify-center rounded-input border-2 border-swan bg-polar px-3 text-body font-bold text-wolf"
              >
                a pinch
              </div>
            ) : (
              <Input
                type="number"
                inputMode="decimal"
                step="any"
                min="0.001"
                placeholder="Qty"
                aria-label={`Quantity for ingredient ${index + 1}`}
                value={row.quantity}
                disabled={disabled}
                error={quantityError}
                onChange={(event) => onChange({ ...row, quantity: event.target.value })}
              />
            )}
          </div>

          <div className="min-w-0 flex-1 md:order-3 md:flex-none">
            <SegmentedControl
              size="sm"
              fullWidth={false}
              ariaLabel={`Unit for ingredient ${index + 1}`}
              options={UNIT_OPTIONS}
              value={row.unit}
              onChange={(nextUnit) =>
                onChange({
                  ...row,
                  unit: nextUnit,
                  unitTouched: true,
                })
              }
              className="w-full md:w-auto"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
