"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api/fetcher";
import type { TemplateDTO, TemplateSaveBody } from "@/types/api";

export const TEMPLATES_QUERY_KEYS = {
  all: ["templates"] as const,
  detail: (id: string) => ["templates", id] as const,
};

export function useTemplatesQuery(initialData?: TemplateDTO[]) {
  return useQuery({
    queryKey: TEMPLATES_QUERY_KEYS.all,
    queryFn: () => apiGet<TemplateDTO[]>("/api/v1/templates"),
    initialData,
  });
}

export function useTemplateQuery(id: string, initialData?: TemplateDTO) {
  return useQuery({
    queryKey: TEMPLATES_QUERY_KEYS.detail(id),
    queryFn: () => apiGet<TemplateDTO>(`/api/v1/templates/${id}`),
    initialData,
  });
}

export function useCreateTemplateMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: TemplateSaveBody) => apiPost<TemplateDTO>("/api/v1/templates", payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEYS.all });
    },
  });
}

export function useUpdateTemplateMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...payload }: TemplateSaveBody & { id: string }) =>
      apiPut<TemplateDTO>(`/api/v1/templates/${id}`, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(TEMPLATES_QUERY_KEYS.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEYS.all });
    },
  });
}

export function useDeleteTemplateMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/api/v1/templates/${id}`),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: TEMPLATES_QUERY_KEYS.detail(id) });
      void queryClient.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEYS.all });
    },
  });
}
