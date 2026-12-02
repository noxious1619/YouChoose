"use client";

import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api/fetcher";
import type { IngredientSuggestionDTO } from "@/types/api";

export const INGREDIENTS_QUERY_KEY = ["ingredients"] as const;

/**
 * Fetches distinct previously used ingredients for client-side combobox autocomplete (AC-ING-01).
 */
export function useIngredientsQuery(initialData?: IngredientSuggestionDTO[]) {
  return useQuery({
    queryKey: INGREDIENTS_QUERY_KEY,
    queryFn: () => apiGet<IngredientSuggestionDTO[]>("/api/v1/ingredients"),
    initialData,
  });
}
