"use client";

import { Tag } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { FilterChip } from "@/components/ui/FilterChip";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { TagDTO } from "@/types/api";

export interface TagFilterBarProps {
  tags: readonly TagDTO[];
  selectedTagIds: readonly string[];
  tagMatch: "any" | "all";
  onToggleTag: (tagId: string) => void;
  onTagMatchChange: (match: "any" | "all") => void;
  onClearTags?: () => void;
}

const MATCH_OPTIONS = [
  { value: "any", label: "Any" },
  { value: "all", label: "All" },
] as const;

/**
 * Responsive horizontal-scroll (mobile) / wrapped (desktop) tag filter bar with
 * `Match: Any | All` toggle shown only when >= 2 tags are selected (docs/04 §5.4, AC-SRCH-04).
 */
export function TagFilterBar({
  tags,
  selectedTagIds,
  tagMatch,
  onToggleTag,
  onTagMatchChange,
  onClearTags,
}: TagFilterBarProps) {
  if (tags.length === 0) {
    return (
      <div className="flex items-center gap-2 text-small text-wolf">
        <Tag aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.25} />
        <span>No tags yet.</span>
        <Link href="/tags" className="font-bold text-sky-ink hover:underline">
          Manage tags
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Filter dishes by tag"
          className="flex w-full min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible"
        >
          {tags.map((tag) => (
            <FilterChip
              key={tag.id}
              color={tag.color}
              selected={selectedTagIds.includes(tag.id)}
              onClick={() => onToggleTag(tag.id)}
            >
              {tag.name}
            </FilterChip>
          ))}
        </div>
      </div>

      {selectedTagIds.length >= 2 || (selectedTagIds.length > 0 && onClearTags) ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {selectedTagIds.length >= 2 ? (
            <div className="flex items-center gap-2">
              <span className="text-small font-bold text-wolf">Match:</span>
              <SegmentedControl
                size="sm"
                fullWidth={false}
                ariaLabel="Tag match mode"
                options={MATCH_OPTIONS}
                value={tagMatch}
                onChange={onTagMatchChange}
              />
            </div>
          ) : (
            <div />
          )}

          {selectedTagIds.length > 0 && onClearTags ? (
            <Button variant="ghost" size="sm" onClick={onClearTags}>
              Clear tags
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
