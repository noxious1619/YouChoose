import { normalize } from "@/lib/domain/normalize";
import type { DishIndexItem, DishSearchResult, IngredientSuggestionDTO } from "@/types/api";

const NAME_COLLATOR = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
});

export interface PreparedDishIndexEntry {
  dish: DishIndexItem;
  nameNorm: string;
  ingNorms: string[];
}

export type DishSortOption = "name" | "newest";
export type TagMatchMode = "any" | "all";

export interface FilterDishesOptions {
  q?: string;
  tagIds?: readonly string[];
  tagMatch?: TagMatchMode;
  sort?: DishSortOption;
}

function hasWordStart(normalizedText: string, token: string): boolean {
  if (!token.includes(" ")) {
    return normalizedText.startsWith(token) || normalizedText.includes(` ${token}`);
  }
  const words = normalizedText.split(" ");
  for (const word of words) {
    if (word.startsWith(token)) return true;
  }
  return false;
}

/**
 * Pre-computes normalized dish names and ingredient names for zero-lag filtering (docs/03 §4.1).
 */
export function prepareDishIndex(dishes: readonly DishIndexItem[]): PreparedDishIndexEntry[] {
  return dishes.map((dish) => ({
    dish,
    nameNorm: normalize(dish.name),
    ingNorms: dish.ingredientNames.map(normalize),
  }));
}

/**
 * Scores a normalized query token against a normalized dish name (docs/03 §4.3).
 */
export function nameScore(nameNorm: string, token: string): number {
  if (!nameNorm.includes(token)) return 0;
  if (nameNorm === token) return 100;
  if (nameNorm.startsWith(token)) return 80;
  if (hasWordStart(nameNorm, token)) return 70;
  return 50;
}

/**
 * Scores a normalized query token against a normalized ingredient name (docs/03 §4.3).
 */
export function ingredientScore(ingNorm: string, token: string): number {
  if (!ingNorm.includes(token)) return 0;
  if (ingNorm === token) return 40;
  if (hasWordStart(ingNorm, token)) return 30;
  return 20;
}

function compareByNameAndId(a: PreparedDishIndexEntry, b: PreparedDishIndexEntry): number {
  const cmp = NAME_COLLATOR.compare(a.nameNorm, b.nameNorm);
  if (cmp !== 0) return cmp;
  return a.dish.id < b.dish.id ? -1 : a.dish.id > b.dish.id ? 1 : 0;
}

/**
 * Sorts prepared dishes by "name" (A–Z collator, tie id) or "newest" (createdAt DESC, tie nameNorm).
 */
export function sortDishes(
  list: readonly PreparedDishIndexEntry[],
  sort: DishSortOption = "name",
): PreparedDishIndexEntry[] {
  const copy = [...list];
  if (sort === "newest") {
    copy.sort((a, b) => {
      if (a.dish.createdAt > b.dish.createdAt) return -1;
      if (a.dish.createdAt < b.dish.createdAt) return 1;
      return compareByNameAndId(a, b);
    });
    return copy;
  }

  copy.sort(compareByNameAndId);
  return copy;
}

/**
 * Runs tag filtering, multi-token AND search across dish + ingredient names, and ranking (docs/03 §4.2).
 * Shared verbatim between client instant search and `GET /api/v1/dishes`.
 */
export function filterDishes(
  index: readonly PreparedDishIndexEntry[],
  options: FilterDishesOptions = {},
): DishSearchResult[] {
  const { q, tagIds, tagMatch = "any", sort = "name" } = options;

  const rawNorm = normalize(q ?? "");
  const tokens: string[] = [];
  if (rawNorm.length > 0) {
    const seen = new Set<string>();
    for (const part of rawNorm.split(" ")) {
      if (part.length > 0 && !seen.has(part)) {
        seen.add(part);
        tokens.push(part);
        if (tokens.length === 6) break;
      }
    }
  }

  let filtered = index;
  if (tagIds !== undefined && tagIds.length > 0) {
    filtered = index.filter((entry) => {
      if (tagMatch === "all") {
        return tagIds.every((tagId) => entry.dish.tagIds.includes(tagId));
      }
      return tagIds.some((tagId) => entry.dish.tagIds.includes(tagId));
    });
  }

  if (tokens.length === 0) {
    return sortDishes(filtered, sort).map((entry) => ({
      dish: entry.dish,
      score: 0,
      nameMatchedAll: true,
      matchedIngredientNames: [],
    }));
  }

  interface ScoredEntry {
    entry: PreparedDishIndexEntry;
    result: DishSearchResult;
  }

  const scored: ScoredEntry[] = [];
  for (const entry of filtered) {
    let total = 0;
    let nameMatchedAll = true;
    let ok = true;

    for (const token of tokens) {
      const ns = nameScore(entry.nameNorm, token);
      let is = 0;
      for (const ingNorm of entry.ingNorms) {
        const s = ingredientScore(ingNorm, token);
        if (s > is) is = s;
      }

      const best = ns > is ? ns : is;
      if (best === 0) {
        ok = false;
        break;
      }
      if (ns === 0) {
        nameMatchedAll = false;
      }
      total += best;
    }

    if (ok) {
      const matchedIngredientNames: string[] = [];
      for (let i = 0; i < entry.dish.ingredientNames.length; i += 1) {
        const ingNorm = entry.ingNorms[i];
        const origName = entry.dish.ingredientNames[i];
        if (
          ingNorm !== undefined &&
          origName !== undefined &&
          tokens.some((t) => ingNorm.includes(t))
        ) {
          matchedIngredientNames.push(origName);
          if (matchedIngredientNames.length === 2) break;
        }
      }

      scored.push({
        entry,
        result: {
          dish: entry.dish,
          score: total,
          nameMatchedAll,
          matchedIngredientNames,
        },
      });
    }
  }

  scored.sort((a, b) => {
    if (b.result.score !== a.result.score) {
      return b.result.score - a.result.score;
    }
    return compareByNameAndId(a.entry, b.entry);
  });

  return scored.map((item) => item.result);
}

/**
 * Ranks user ingredient suggestions for autocomplete by match tier, frequency, and name (docs/03 §4.4).
 */
export function suggestIngredients(
  all: readonly IngredientSuggestionDTO[],
  input: string,
  limit = 8,
): IngredientSuggestionDTO[] {
  const q = normalize(input);
  if (q.length === 0) return [];

  const matches: Array<{ group: 0 | 1 | 2; item: IngredientSuggestionDTO }> = [];

  for (const item of all) {
    const norm = item.nameNormalized;
    if (norm.startsWith(q)) {
      matches.push({ group: 0, item });
    } else if (hasWordStart(norm, q)) {
      matches.push({ group: 1, item });
    } else if (norm.includes(q)) {
      matches.push({ group: 2, item });
    }
  }

  matches.sort((a, b) => {
    if (a.group !== b.group) return a.group - b.group;
    if (b.item.usageCount !== a.item.usageCount) {
      return b.item.usageCount - a.item.usageCount;
    }
    return NAME_COLLATOR.compare(a.item.name, b.item.name);
  });

  return matches.slice(0, limit).map((m) => m.item);
}
