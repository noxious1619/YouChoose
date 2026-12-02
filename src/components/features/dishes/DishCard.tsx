"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { DishImage } from "@/components/ui/DishImage";
import { TagChip } from "@/components/ui/TagChip";
import type { DishSearchResult, TagDTO } from "@/types/api";

export interface DishCardProps {
  result: DishSearchResult;
  tagMap: ReadonlyMap<string, TagDTO>;
  onImageError?: (imageUrl: string | null) => void;
}

/**
 * Pressable 4:3 photo-topped recipe card showing 2-line title, ingredient match hint
 * (when matched by ingredient rather than dish name), and <= 2 tag pills (docs/04 §5.3).
 */
export function DishCard({ result, tagMap, onImageError }: DishCardProps) {
  const { dish, matchedIngredientNames, nameMatchedAll } = result;
  const resolvedTags = dish.tagIds
    .map((id) => tagMap.get(id))
    .filter((tag): tag is TagDTO => tag !== undefined);
  const visibleTags = resolvedTags.slice(0, 2);
  const overflowCount = Math.max(0, resolvedTags.length - 2);
  const showIngredientHint = matchedIngredientNames.length > 0 && !nameMatchedAll;

  return (
    <Link
      href={`/dishes/${dish.id}`}
      className="group block h-full rounded-xl focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
    >
      <Card variant="pressable" padding="none" className="flex h-full flex-col overflow-hidden">
        <DishImage
          dishId={dish.id}
          dishName={dish.name}
          imageUrl={dish.imageUrl}
          variant="card"
          onImageError={() => onImageError?.(dish.imageUrl)}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-2 p-3.5">
          <h2 className="line-clamp-2 text-card-title font-extrabold text-eel break-words">
            {dish.name}
          </h2>

          {showIngredientHint ? (
            <p className="line-clamp-1 text-small font-semibold text-leaf-ink">
              Has {matchedIngredientNames.join(", ")}
            </p>
          ) : null}

          {visibleTags.length > 0 ? (
            <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
              {visibleTags.map((tag) => (
                <TagChip key={tag.id} color={tag.color} leadingDot>
                  {tag.name}
                </TagChip>
              ))}
              {overflowCount > 0 ? (
                <span className="inline-flex h-6 items-center rounded-full bg-polar px-2 text-caption text-wolf">
                  +{overflowCount}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </Card>
    </Link>
  );
}
