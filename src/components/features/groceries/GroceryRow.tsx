"use client";

import { Checkbox } from "@/components/ui/Checkbox";
import { formatQuantity } from "@/lib/domain/format";
import { cn } from "@/lib/utils/cn";
import type { GroceryItemDTO } from "@/types/api";

export interface GroceryRowProps {
  item: GroceryItemDTO;
  flashOnScale: boolean;
  onToggle: () => void;
}

/**
 * Single checkable grocery line item (docs/04 §4.7 & §7.8).
 * `pinch` items render inline as `<Name> (pinch)` with no trailing quantity (NN-06).
 */
export function GroceryRow({ item, flashOnScale, onToggle }: GroceryRowProps) {
  const isPinch = item.unit === "pinch" || item.quantity === null;
  const label = isPinch ? `${item.name} (pinch)` : item.name;
  const trailing = isPinch
    ? undefined
    : `${formatQuantity(Math.round((item.quantity ?? 0) * 1000))} ${item.unit}`;

  return (
    <Checkbox
      checked={item.checked}
      onCheckedChange={() => onToggle()}
      label={label}
      trailing={trailing}
      className={cn(!isPinch && flashOnScale && "animate-grocery-flash")}
    />
  );
}
