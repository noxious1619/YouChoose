"use client";

import { ExternalLink, MoreHorizontal, RefreshCw, Repeat2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DishImage } from "@/components/ui/DishImage";
import { IconButton } from "@/components/ui/IconButton";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/Menu";
import { TagChip } from "@/components/ui/TagChip";
import { cn } from "@/lib/utils/cn";
import type { PlanSlotDTO } from "@/types/api";

export interface SlotRowProps {
  slot: PlanSlotDTO;
  editMode: boolean;
  isRerolling: boolean;
  onImageError?: (url: string | null) => void;
  onSwap: () => void;
  onReroll: () => void;
  onRemove: () => void;
}

/**
 * Single planned meal slot row showing tag chip (`color={null}` fallback per NN-12),
 * 48 px dish tile, and View vs. Edit mode controls (`DEC-002`, docs/04 §5.6).
 */
export function SlotRow({
  slot,
  editMode,
  isRerolling,
  onImageError,
  onSwap,
  onReroll,
  onRemove,
}: SlotRowProps) {
  const router = useRouter();
  const hasDish = slot.dish !== null;

  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 rounded-lg border-2 p-3 transition-colors duration-fast",
        hasDish ? "border-swan bg-snow" : "border-dashed border-line-strong bg-polar/70",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <TagChip color={slot.tag?.color ?? null} leadingDot>
          {slot.tagName}
        </TagChip>

        {editMode ? (
          <div className="flex items-center gap-1">
            {isRerolling ? (
              <span
                role="status"
                aria-label="Picking another dish"
                className="inline-flex size-11 items-center justify-center rounded-input border-2 border-swan bg-polar text-sky-ink"
              >
                <RefreshCw
                  aria-hidden="true"
                  className="size-4 animate-spin motion-reduce:animate-none"
                  strokeWidth={2.5}
                />
              </span>
            ) : (
              <Menu
                trigger={
                  <IconButton label={`Meal options for ${slot.tagName}`} variant="ghost">
                    <MoreHorizontal
                      aria-hidden="true"
                      className="size-5 text-wolf"
                      strokeWidth={2.25}
                    />
                  </IconButton>
                }
              >
                <MenuItem
                  icon={<Repeat2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                  onSelect={onSwap}
                >
                  Swap dish
                </MenuItem>
                <MenuItem
                  icon={<RefreshCw aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                  onSelect={onReroll}
                >
                  {hasDish ? "Reroll" : "Pick for me"}
                </MenuItem>
                {slot.dish ? (
                  <MenuItem
                    icon={<ExternalLink aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                    onSelect={() => router.push(`/dishes/${slot.dish!.id}`)}
                  >
                    View recipe
                  </MenuItem>
                ) : null}
                <MenuSeparator />
                <MenuItem
                  destructive
                  icon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                  onSelect={onRemove}
                >
                  Remove meal
                </MenuItem>
              </Menu>
            )}
          </div>
        ) : null}
      </div>

      {slot.dish ? (
        editMode ? (
          <div className="flex min-w-0 items-center gap-3">
            <DishImage
              dishId={slot.dish.id}
              dishName={slot.dish.name}
              imageUrl={slot.dish.imageUrl}
              variant="slot"
              onImageError={() => onImageError?.(slot.dish?.imageUrl ?? null)}
            />
            <Link
              href={`/dishes/${slot.dish.id}`}
              className={cn(
                "min-w-0 flex-1 text-body font-bold text-eel hover:text-sky-ink hover:underline focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 line-clamp-2 break-words transition-opacity duration-base",
                isRerolling && "opacity-60",
              )}
            >
              {slot.dish.name}
            </Link>
          </div>
        ) : (
          <Link
            href={`/dishes/${slot.dish.id}`}
            className="flex min-h-12 min-w-0 items-center gap-3 rounded-md focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
          >
            <DishImage
              dishId={slot.dish.id}
              dishName={slot.dish.name}
              imageUrl={slot.dish.imageUrl}
              variant="slot"
              onImageError={() => onImageError?.(slot.dish?.imageUrl ?? null)}
            />
            <span className="min-w-0 flex-1 text-body font-bold text-eel hover:text-sky-ink line-clamp-2 break-words">
              {slot.dish.name}
            </span>
          </Link>
        )
      ) : editMode ? (
        <button
          type="button"
          onClick={onSwap}
          className="flex min-h-12 w-full items-center justify-center rounded-md border-2 border-dashed border-sky-face bg-sky-tint/60 px-3 py-2 text-small font-extrabold text-sky-ink transition-colors duration-instant hover:bg-sky-tint focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
        >
          Empty — choose a dish
        </button>
      ) : (
        <div className="flex min-h-12 items-center px-1 text-small font-semibold text-wolf">
          No meal picked
        </div>
      )}
    </div>
  );
}
