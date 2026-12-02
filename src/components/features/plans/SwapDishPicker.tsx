"use client";

import { SearchX } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { DishImage } from "@/components/ui/DishImage";
import { FilterChip } from "@/components/ui/FilterChip";
import { SearchInput } from "@/components/ui/SearchInput";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { TagChip } from "@/components/ui/TagChip";
import { formatDayLabel } from "@/lib/domain/dates";
import { filterDishes, prepareDishIndex } from "@/lib/domain/search";
import { cn } from "@/lib/utils/cn";
import type { DishIndexItem, DishSearchResult, PlanSlotDTO, TagDTO } from "@/types/api";

export interface SwapDishPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slot: PlanSlotDTO | null;
  dayDate: string;
  dishes: readonly DishSearchResult[];
  tags: readonly TagDTO[];
  isUpdating?: boolean;
  onSelectDish: (dish: DishIndexItem) => void;
  onClearSlot?: () => void;
}

function SwapDishPickerBody({
  slot,
  dishes,
  tags,
  isUpdating,
  onSelectDish,
  onClearSlot,
}: Omit<SwapDishPickerProps, "open" | "onOpenChange" | "dayDate"> & { slot: PlanSlotDTO }) {
  const tagMap = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);

  const slotTagHasDishes = useMemo(() => {
    if (!slot.tag) return false;
    const tagId = slot.tag.id;
    return dishes.some((item) => item.dish.tagIds.includes(tagId));
  }, [dishes, slot.tag]);

  // Auto-enable "Show all dishes" when the slot's tag pool is empty or tag was deleted (docs/01 S10).
  const defaultShowAll = !slot.tag || !slotTagHasDishes;

  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(defaultShowAll);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(() =>
    defaultShowAll || !slot.tag ? [] : [slot.tag.id],
  );

  const prepared = useMemo(() => prepareDishIndex(dishes.map((item) => item.dish)), [dishes]);

  const activeTagFilterIds = useMemo(
    () => (showAll ? selectedTagIds : slot.tag ? [slot.tag.id] : []),
    [showAll, selectedTagIds, slot.tag],
  );

  const filteredResults = useMemo(
    () =>
      filterDishes(prepared, {
        q: query,
        tagIds: activeTagFilterIds,
        tagMatch: "any",
        sort: "name",
      }),
    [prepared, query, activeTagFilterIds],
  );

  function handleToggleShowAll(nextChecked: boolean) {
    setShowAll(nextChecked);
    if (nextChecked) {
      setSelectedTagIds([]);
    } else {
      setSelectedTagIds(slot.tag ? [slot.tag.id] : []);
    }
  }

  function handleToggleTag(tagId: string) {
    setShowAll(true);
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId],
    );
  }

  return (
    <div className="space-y-3.5">
      <SearchInput
        value={query}
        onValueChange={setQuery}
        placeholder="Search dishes or ingredients"
        aria-label="Search dishes to pick"
      />

      {slot.tag ? (
        <div className="flex w-full min-w-0 items-center gap-2 overflow-x-auto pb-0.5">
          {tags.map((tag) => {
            const isSelected = activeTagFilterIds.includes(tag.id);
            return (
              <FilterChip
                key={tag.id}
                color={tag.color}
                selected={isSelected}
                onClick={() => handleToggleTag(tag.id)}
              >
                {tag.name}
              </FilterChip>
            );
          })}
        </div>
      ) : null}

      <div className="rounded-lg border-2 border-swan bg-polar px-3.5 py-2">
        <Switch
          checked={showAll}
          onCheckedChange={handleToggleShowAll}
          label="Show all dishes"
          description={
            slot.tag
              ? `Show recipes outside ${slot.tagName}`
              : "Tag was deleted; showing all dishes"
          }
          disabled={!slot.tag}
        />
      </div>

      {filteredResults.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border-2 border-swan bg-polar px-4 py-8 text-center">
          <SearchX aria-hidden="true" className="size-8 text-wolf" strokeWidth={2.25} />
          <p className="mt-3 text-body font-extrabold text-eel">
            {query.trim().length > 0 ? "No dishes match" : "No dishes with this tag"}
          </p>
          <p className="mt-1 text-small text-wolf">
            {query.trim().length > 0
              ? 'Try a different word or turn on "Show all dishes".'
              : 'Turn on "Show all dishes" to pick any dish.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {filteredResults.map((result) => {
            const isCurrent = slot.dish?.id === result.dish.id;
            const firstTag = result.dish.tagIds
              .map((id) => tagMap.get(id))
              .find((tag): tag is TagDTO => tag !== undefined);
            const showIngredientHint =
              result.matchedIngredientNames.length > 0 && !result.nameMatchedAll;

            return (
              <li key={result.dish.id}>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => onSelectDish(result.dish)}
                  className={cn(
                    "flex min-h-14 w-full items-center gap-3 rounded-xl border-2 p-2.5 text-left transition-colors duration-instant focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 disabled:opacity-60",
                    isCurrent
                      ? "border-leaf-face bg-leaf-tint/40"
                      : "border-swan bg-snow hover:border-line-strong hover:bg-polar/50",
                  )}
                >
                  <DishImage
                    dishId={result.dish.id}
                    dishName={result.dish.name}
                    imageUrl={result.dish.imageUrl}
                    variant="slot"
                  />

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-body font-bold text-eel">{result.dish.name}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {firstTag ? (
                        <TagChip color={firstTag.color} leadingDot>
                          {firstTag.name}
                        </TagChip>
                      ) : null}
                      {showIngredientHint ? (
                        <span className="truncate text-caption text-leaf-ink">
                          Has {result.matchedIngredientNames.join(", ")}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {isCurrent ? (
                    <span className="shrink-0 rounded-full border-2 border-leaf-depth bg-leaf-face px-2.5 py-0.5 text-caption font-extrabold text-leaf-on">
                      Current
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {slot.dish && onClearSlot ? (
        <div className="pt-1">
          <Button variant="ghost" fullWidth size="sm" disabled={isUpdating} onClick={onClearSlot}>
            Clear meal slot
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Swap Dish Picker bottom sheet (< md) / centered modal (>= md) matching docs/07 #35
 * and immediate tap-to-apply per docs/01 S10.
 */
export function SwapDishPicker({
  open,
  onOpenChange,
  slot,
  dayDate,
  dishes,
  tags,
  isUpdating = false,
  onSelectDish,
  onClearSlot,
}: SwapDishPickerProps) {
  const subtitle = slot && dayDate ? `For ${slot.tagName} · ${formatDayLabel(dayDate)}` : undefined;

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Pick a dish" subtitle={subtitle}>
      {open && slot ? (
        <SwapDishPickerBody
          key={slot.id}
          slot={slot}
          dishes={dishes}
          tags={tags}
          isUpdating={isUpdating}
          onSelectDish={onSelectDish}
          onClearSlot={onClearSlot}
        />
      ) : null}
    </Sheet>
  );
}
