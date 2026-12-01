"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPatch } from "@/lib/api/fetcher";
import type { MeDTO } from "@/types/api";

export const ME_QUERY_KEY = ["me"] as const;

export function useMeQuery(initialData?: MeDTO) {
  return useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: () => apiGet<MeDTO>("/api/v1/me"),
    initialData,
  });
}

export function useUpdateMeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { displayName: string | null }) => apiPatch<MeDTO>("/api/v1/me", payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(ME_QUERY_KEY, updated);
    },
  });
}

export function useDeleteAccountMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiDelete<void>("/api/v1/me", { confirm: "DELETE" }),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}
