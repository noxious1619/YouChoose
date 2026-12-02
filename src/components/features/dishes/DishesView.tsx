"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Plus, SearchX, UtensilsCrossed } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DishCard } from "@/components/features/dishes/DishCard";
import { TagFilterBar } from "@/components/features/dishes/TagFilterBar";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchInput } from "@/components/ui/SearchInput";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { DISHES_QUERY_KEYS, useDishesIndexQuery } from "@/hooks/useDishes";
import { useTagsQuery } from "@/hooks/useTags";
import { LIMITS } from "@/lib/constants";
import { filterDishes, prepareDishIndex } from "@/lib/domain/search";
import type { DishSearchResult, TagDTO } from "@/types/api";

type SortMode = "name" | "newest";

function parseTagIdsParam(raw: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      ids.push(trimmed);
    }
  }
  return ids;
}

function parseMatchParam(raw: string | null): "any" | "all" {
  return raw === "all" ? "all" : "any";
}

function parseSortParam(raw: string | null): SortMode {
  return raw === "newest" ? "newest" : "name";
}

function buildSearchString(state: {
  q: string;
  tagIds: readonly string[];
  tagMatch: "any" | "all";
  sort: SortMode;
}): string {
  const params = new URLSearchParams();
  if (state.q.trim().length > 0) {
    params.set("q", state.q);
  }
  if (state.tagIds.length > 0) {
    params.set("tags", state.tagIds.join(","));
  }
  if (state.tagIds.length >= 2 && state.tagMatch === "all") {
    params.set("match", "all");
  }
  if (state.sort === "newest") {
    params.set("sort", "newest");
  }
  return params.toString();
}

export function DishesSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
      {Array.from({ length: 6 }, (_, index) => (
        <Card key={index} padding="none" className="overflow-hidden">
          <Skeleton className="aspect-[4/3] w-full rounded-none" />
          <div className="space-y-2 p-3.5">
            <Skeleton className="h-5 w-4/5" />
            <div className="flex gap-1.5">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-14 rounded-full" />
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

/**
 * Recipe Dictionary library view (`S5`, docs/01 §6, docs/03 §4.2–4.3, docs/04 §7.2).
 */
export function DishesView({
  initialDishes,
  initialTags,
}: {
  initialDishes: DishSearchResult[];
  initialTags: TagDTO[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const {
    data: dishes = initialDishes,
    isLoading: isDishesLoading,
    isError: isDishesError,
    refetch: refetchDishes,
  } = useDishesIndexQuery(initialDishes);

  const { data: tags = initialTags } = useTagsQuery(initialTags);

  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(() =>
    parseTagIdsParam(searchParams.get("tags")),
  );
  const [tagMatch, setTagMatch] = useState<"any" | "all">(() =>
    parseMatchParam(searchParams.get("match")),
  );
  const [sort, setSort] = useState<SortMode>(() => parseSortParam(searchParams.get("sort")));

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const retriedUrlsRef = useRef<Set<string>>(new Set());
  const lastWrittenSearchRef = useRef<string | null>(null);

  // Sync URL query params back into local state on Back/Forward navigation.
  useEffect(() => {
    const rawSearch = searchParams.toString();
    if (lastWrittenSearchRef.current !== null && rawSearch === lastWrittenSearchRef.current) {
      return;
    }
    setQuery(searchParams.get("q") ?? "");
    setSelectedTagIds(parseTagIdsParam(searchParams.get("tags")));
    setTagMatch(parseMatchParam(searchParams.get("match")));
    setSort(parseSortParam(searchParams.get("sort")));
  }, [searchParams]);

  // Write canonical search/filter state to URL with zero network requests (AC-SRCH-05, AC-PERF-01).
  const syncUrl = useCallback(
    (next: { q: string; tagIds: readonly string[]; tagMatch: "any" | "all"; sort: SortMode }) => {
      const qs = buildSearchString(next);
      lastWrittenSearchRef.current = qs;
      const target = qs ? `${pathname}?${qs}` : pathname;
      window.history.replaceState(null, "", target);
    },
    [pathname],
  );

  // Desktop `/` keyboard shortcut focuses the search box (docs/01 S5).
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const active = document.activeElement;
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement ||
        (active instanceof HTMLElement && active.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const preparedIndex = useMemo(() => prepareDishIndex(dishes.map((item) => item.dish)), [dishes]);
  const tagMap = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);

  const filteredDishes = useMemo(
    () =>
      filterDishes(preparedIndex, {
        q: query,
        tagIds: selectedTagIds,
        tagMatch,
        sort,
      }),
    [preparedIndex, query, selectedTagIds, tagMatch, sort],
  );

  const isSearching = query.trim().length > 0;
  const atLimit = dishes.length >= LIMITS.DISHES_PER_USER;
  const hasActiveFilters = isSearching || selectedTagIds.length > 0;

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    syncUrl({ q: nextQuery, tagIds: selectedTagIds, tagMatch, sort });
  }

  function handleToggleTag(tagId: string) {
    const nextIds = selectedTagIds.includes(tagId)
      ? selectedTagIds.filter((id) => id !== tagId)
      : [...selectedTagIds, tagId];
    setSelectedTagIds(nextIds);
    syncUrl({ q: query, tagIds: nextIds, tagMatch, sort });
  }

  function handleMatchChange(nextMatch: "any" | "all") {
    setTagMatch(nextMatch);
    syncUrl({ q: query, tagIds: selectedTagIds, tagMatch: nextMatch, sort });
  }

  function handleSortChange(nextSort: SortMode) {
    setSort(nextSort);
    syncUrl({ q: query, tagIds: selectedTagIds, tagMatch, sort: nextSort });
  }

  function handleClearFilters() {
    setQuery("");
    setSelectedTagIds([]);
    setTagMatch("any");
    syncUrl({ q: "", tagIds: [], tagMatch: "any", sort });
  }

  function handleImageError(imageUrl: string | null) {
    if (!imageUrl || retriedUrlsRef.current.has(imageUrl)) return;
    retriedUrlsRef.current.add(imageUrl);
    void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.index });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Your dishes"
        countBadge={dishes.length}
        actions={
          dishes.length > 0 ? (
            <div className="hidden md:block">
              <Button
                variant="primary"
                leftIcon={<Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />}
                disabled={atLimit}
                onClick={() => router.push("/dishes/new")}
              >
                Add dish
              </Button>
            </div>
          ) : undefined
        }
      />

      {atLimit ? (
        <Banner tone="warning" title="Dish limit reached">
          You&apos;ve saved all {LIMITS.DISHES_PER_USER} dishes. Delete a dish before adding a new
          one.
        </Banner>
      ) : null}

      {isDishesError ? (
        <Banner
          tone="error"
          title="Couldn't load your dishes"
          action={
            <Button variant="secondary" size="sm" onClick={() => void refetchDishes()}>
              Try again
            </Button>
          }
        >
          Check your connection and try again.
        </Banner>
      ) : null}

      {dishes.length > 0 ? (
        <div className="space-y-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="min-w-0 flex-1">
              <SearchInput
                ref={searchInputRef}
                value={query}
                onValueChange={handleQueryChange}
                placeholder="Search dishes or ingredients (press /)"
                aria-label="Search dishes or ingredients"
              />
            </div>

            <div className="w-full shrink-0 md:w-44">
              <Select
                aria-label="Sort dishes"
                disabled={isSearching}
                value={isSearching ? "best" : sort}
                onChange={(event) => {
                  const val = event.target.value;
                  if (val === "name" || val === "newest") {
                    handleSortChange(val);
                  }
                }}
              >
                {isSearching ? <option value="best">Best match</option> : null}
                <option value="name">Sort: A–Z</option>
                <option value="newest">Sort: Newest</option>
              </Select>
            </div>
          </div>

          <TagFilterBar
            tags={tags}
            selectedTagIds={selectedTagIds}
            tagMatch={tagMatch}
            onToggleTag={handleToggleTag}
            onTagMatchChange={handleMatchChange}
            onClearTags={() => {
              setSelectedTagIds([]);
              setTagMatch("any");
              syncUrl({ q: query, tagIds: [], tagMatch: "any", sort });
            }}
          />

          {hasActiveFilters ? (
            <p className="text-small font-semibold text-wolf">
              Showing {filteredDishes.length} of {dishes.length}{" "}
              {dishes.length === 1 ? "dish" : "dishes"}
            </p>
          ) : null}
        </div>
      ) : null}

      {isDishesLoading ? (
        <DishesSkeleton />
      ) : dishes.length === 0 ? (
        <Card>
          <EmptyState
            hue="leaf"
            icon={<UtensilsCrossed aria-hidden="true" className="size-10" strokeWidth={2.25} />}
            title="Add your first dish"
            body="Save your favorite recipes once, then spin them into daily or weekly meal plans."
            action={
              <Button
                variant="primary"
                size="lg"
                leftIcon={<Plus aria-hidden="true" className="size-5" strokeWidth={2.5} />}
                onClick={() => router.push("/dishes/new")}
              >
                Add dish
              </Button>
            }
          />
        </Card>
      ) : filteredDishes.length === 0 ? (
        <Card>
          <EmptyState
            hue="sky"
            icon={<SearchX aria-hidden="true" className="size-10" strokeWidth={2.25} />}
            title="No dishes match"
            body="Nothing matched your search or tags. Try fewer filters or add it as a new dish."
            action={
              <Button variant="secondary" onClick={handleClearFilters}>
                Clear filters
              </Button>
            }
            secondaryAction={
              !atLimit ? (
                <Button variant="primary" onClick={() => router.push("/dishes/new")}>
                  Add dish
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {filteredDishes.map((result) => (
            <DishCard
              key={result.dish.id}
              result={result}
              tagMap={tagMap}
              onImageError={handleImageError}
            />
          ))}
        </div>
      )}

      {dishes.length > 0 ? (
        <button
          type="button"
          aria-label="Add dish"
          disabled={atLimit}
          onClick={() => router.push("/dishes/new")}
          className="fixed right-4 bottom-24 z-20 inline-flex size-14 items-center justify-center rounded-full border-2 border-leaf-depth bg-leaf-face text-leaf-on shadow-depth-leaf transition-[transform,box-shadow,filter] duration-instant ease-press hover:brightness-[1.04] focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 active:translate-y-[4px] active:shadow-none disabled:cursor-not-allowed disabled:border-disabled-depth disabled:bg-disabled-face disabled:text-hare disabled:shadow-depth-secondary md:hidden"
        >
          <Plus aria-hidden="true" className="size-7" strokeWidth={2.5} />
        </button>
      ) : null}
    </div>
  );
}
