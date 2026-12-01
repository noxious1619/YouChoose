"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api/fetcher";
import type { TagColor } from "@/lib/constants";
import type { TagDTO } from "@/types/api";

export const TAGS_QUERY_KEY = ["tags"] as const;

export function useTagsQuery(initialData?: TagDTO[]) {
  return useQuery({
    queryKey: TAGS_QUERY_KEY,
    queryFn: () => apiGet<TagDTO[]>("/api/v1/tags"),
    initialData,
  });
}

export function useCreateTagMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { name: string; color: TagColor }) =>
      apiPost<TagDTO>("/api/v1/tags", payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
    },
  });
}

export function useUpdateTagMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string; name?: string; color?: TagColor }) =>
      apiPatch<TagDTO>(`/api/v1/tags/${id}`, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["templates"] });
    },
  });
}

export function useDeleteTagMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/api/v1/tags/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
    },
  });
}
