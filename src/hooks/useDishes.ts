"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GROCERIES_QUERY_KEYS } from "@/hooks/grocery-keys";
import { INGREDIENTS_QUERY_KEY } from "@/hooks/useIngredients";
import { TAGS_QUERY_KEY } from "@/hooks/useTags";
import { apiDelete, apiGet, apiPost, apiPut, apiPutFormData } from "@/lib/api/fetcher";
import type { DishDTO, DishSaveBody, DishSearchResult, ImageUploadResponseDTO } from "@/types/api";

export const DISHES_QUERY_KEYS = {
  all: ["dishes"] as const,
  index: ["dishes", "index"] as const,
  detail: (id: string) => ["dishes", "detail", id] as const,
};

/**
 * Loads the user's dish index once for instant client-side filtering via filterDishes() (AC-SRCH-01).
 */
export function useDishesIndexQuery(initialData?: DishSearchResult[]) {
  return useQuery({
    queryKey: DISHES_QUERY_KEYS.index,
    queryFn: () => apiGet<DishSearchResult[]>("/api/v1/dishes"),
    initialData,
  });
}

/**
 * Loads a single dish detail by ID.
 */
export function useDishQuery(id: string, initialData?: DishDTO) {
  return useQuery({
    queryKey: DISHES_QUERY_KEYS.detail(id),
    queryFn: () => apiGet<DishDTO>(`/api/v1/dishes/${id}`),
    initialData,
    enabled: Boolean(id),
  });
}

/**
 * Creates or updates a dish (atomic RPC save_dish; image handled by separate endpoint).
 */
export function useSaveDishMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { id?: string; body: DishSaveBody }) =>
      payload.id
        ? apiPut<DishDTO>(`/api/v1/dishes/${payload.id}`, payload.body)
        : apiPost<DishDTO>("/api/v1/dishes", payload.body),
    onSuccess: (saved) => {
      queryClient.setQueryData(DISHES_QUERY_KEYS.detail(saved.id), saved);
      void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.index });
      void queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: INGREDIENTS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: GROCERIES_QUERY_KEYS.all });
    },
  });
}

/**
 * Deletes a dish and clears cached detail/tag/ingredient entries cleanly.
 */
export function useDeleteDishMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/api/v1/dishes/${id}`),
    onSuccess: (_, dishId) => {
      queryClient.removeQueries({ queryKey: DISHES_QUERY_KEYS.detail(dishId) });
      void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.index });
      void queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: INGREDIENTS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: GROCERIES_QUERY_KEYS.all });
    },
  });
}

/**
 * Uploads or replaces the single private photo for a dish (NN-09).
 */
export function useUploadDishImageMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ dishId, file }: { dishId: string; file: File }) => {
      const formData = new FormData();
      formData.append("file", file);
      return apiPutFormData<ImageUploadResponseDTO>(`/api/v1/dishes/${dishId}/image`, formData);
    },
    onSuccess: (result, { dishId }) => {
      queryClient.setQueryData<DishDTO>(DISHES_QUERY_KEYS.detail(dishId), (prev) =>
        prev ? { ...prev, imageUrl: result.imageUrl } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.index });
    },
  });
}

/**
 * Removes the private photo for a dish.
 */
export function useDeleteDishImageMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dishId: string) => apiDelete<void>(`/api/v1/dishes/${dishId}/image`),
    onSuccess: (_, dishId) => {
      queryClient.setQueryData<DishDTO>(DISHES_QUERY_KEYS.detail(dishId), (prev) =>
        prev ? { ...prev, imageUrl: null } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.index });
    },
  });
}
