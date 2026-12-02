"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GROCERIES_QUERY_KEYS } from "@/hooks/grocery-keys";
import { DISHES_QUERY_KEYS } from "@/hooks/useDishes";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api/fetcher";
import type { PlanTimeframe } from "@/lib/constants";
import { addDays, endDate } from "@/lib/domain/dates";
import type {
  GeneratePlanResponseDTO,
  PlanDTO,
  PlanSlotDishRef,
  PlanSummaryDTO,
  RerollSlotResponseDTO,
  SlotDTO,
  WarningDTO,
} from "@/types/api";

export const PLANS_QUERY_KEYS = {
  all: ["plans"] as const,
  list: ["plans", "list"] as const,
  detail: (id: string) => ["plans", "detail", id] as const,
  warnings: (id: string) => ["plans", "warnings", id] as const,
};

export function usePlansQuery(initialData?: PlanSummaryDTO[]) {
  return useQuery({
    queryKey: PLANS_QUERY_KEYS.list,
    queryFn: () => apiGet<PlanSummaryDTO[]>("/api/v1/plans"),
    initialData,
  });
}

export function usePlanQuery(planId: string, initialData?: PlanDTO) {
  return useQuery({
    queryKey: PLANS_QUERY_KEYS.detail(planId),
    queryFn: () => apiGet<PlanDTO>(`/api/v1/plans/${planId}`),
    initialData,
    enabled: Boolean(planId),
  });
}

/**
 * In-memory transient warnings surfaced after plan generation or reshuffle (zero localStorage).
 */
export function usePlanWarningsQuery(planId: string) {
  return useQuery({
    queryKey: PLANS_QUERY_KEYS.warnings(planId),
    queryFn: (): WarningDTO[] => [],
    initialData: [] as WarningDTO[],
    enabled: false,
  });
}

export function useGeneratePlanMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: {
      timeframe: PlanTimeframe;
      startDate: string;
      templateId: string;
      peopleCount: number;
      name: string | null;
    }) => apiPost<GeneratePlanResponseDTO>("/api/v1/plans/generate", payload),
    onSuccess: (result) => {
      queryClient.setQueryData(PLANS_QUERY_KEYS.detail(result.plan.id), result.plan);
      queryClient.setQueryData(PLANS_QUERY_KEYS.warnings(result.plan.id), result.warnings);
      void queryClient.invalidateQueries({ queryKey: PLANS_QUERY_KEYS.list });
      void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.all });
      void queryClient.invalidateQueries({
        queryKey: GROCERIES_QUERY_KEYS.detail(result.plan.id),
      });
    },
  });
}

export function useUpdatePlanMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      planId,
      ...payload
    }: {
      planId: string;
      name?: string;
      peopleCount?: number;
      startDate?: string;
    }) => apiPatch<PlanDTO>(`/api/v1/plans/${planId}`, payload),
    onMutate: async (variables) => {
      const { planId, name, peopleCount, startDate } = variables;
      await Promise.all([
        queryClient.cancelQueries({ queryKey: PLANS_QUERY_KEYS.detail(planId) }),
        queryClient.cancelQueries({ queryKey: PLANS_QUERY_KEYS.list }),
      ]);

      const previousDetail = queryClient.getQueryData<PlanDTO>(PLANS_QUERY_KEYS.detail(planId));
      const previousList = queryClient.getQueryData<PlanSummaryDTO[]>(PLANS_QUERY_KEYS.list);

      if (previousDetail) {
        const nextStart = startDate ?? previousDetail.startDate;
        const nextEnd = startDate
          ? endDate(nextStart, previousDetail.numDays)
          : previousDetail.endDate;
        queryClient.setQueryData<PlanDTO>(PLANS_QUERY_KEYS.detail(planId), {
          ...previousDetail,
          name: name ?? previousDetail.name,
          peopleCount: peopleCount ?? previousDetail.peopleCount,
          startDate: nextStart,
          endDate: nextEnd,
          days: startDate
            ? previousDetail.days.map((day) => ({
                ...day,
                date: addDays(nextStart, day.dayIndex),
              }))
            : previousDetail.days,
        });
      }

      if (previousList) {
        queryClient.setQueryData<PlanSummaryDTO[]>(
          PLANS_QUERY_KEYS.list,
          previousList.map((item) => {
            if (item.id !== planId) return item;
            const nextStart = startDate ?? item.startDate;
            const nextEnd = startDate ? endDate(nextStart, item.numDays) : item.endDate;
            return {
              ...item,
              name: name ?? item.name,
              peopleCount: peopleCount ?? item.peopleCount,
              startDate: nextStart,
              endDate: nextEnd,
            };
          }),
        );
      }

      return { previousDetail, previousList };
    },
    onError: (_, variables, context) => {
      if (context?.previousDetail) {
        queryClient.setQueryData(PLANS_QUERY_KEYS.detail(variables.planId), context.previousDetail);
      }
      if (context?.previousList) {
        queryClient.setQueryData(PLANS_QUERY_KEYS.list, context.previousList);
      }
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(PLANS_QUERY_KEYS.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: PLANS_QUERY_KEYS.list });
      void queryClient.invalidateQueries({ queryKey: GROCERIES_QUERY_KEYS.detail(updated.id) });
    },
  });
}

export function useDeletePlanMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (planId: string) => apiDelete<void>(`/api/v1/plans/${planId}`),
    onMutate: async (planId) => {
      await queryClient.cancelQueries({ queryKey: PLANS_QUERY_KEYS.list });
      const previousList = queryClient.getQueryData<PlanSummaryDTO[]>(PLANS_QUERY_KEYS.list);
      if (previousList) {
        queryClient.setQueryData<PlanSummaryDTO[]>(
          PLANS_QUERY_KEYS.list,
          previousList.filter((item) => item.id !== planId),
        );
      }
      return { previousList };
    },
    onError: (_, __, context) => {
      if (context?.previousList) {
        queryClient.setQueryData(PLANS_QUERY_KEYS.list, context.previousList);
      }
    },
    onSuccess: (_, planId) => {
      queryClient.removeQueries({ queryKey: PLANS_QUERY_KEYS.detail(planId) });
      queryClient.removeQueries({ queryKey: PLANS_QUERY_KEYS.warnings(planId) });
      queryClient.removeQueries({ queryKey: GROCERIES_QUERY_KEYS.detail(planId) });
      void queryClient.invalidateQueries({ queryKey: PLANS_QUERY_KEYS.list });
      void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: GROCERIES_QUERY_KEYS.detail(planId) });
    },
  });
}

export function useReshufflePlanMutation(planId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (scope: "all" | "empty") =>
      apiPost<GeneratePlanResponseDTO>(`/api/v1/plans/${planId}/reshuffle`, { scope }),
    onSuccess: (result) => {
      queryClient.setQueryData(PLANS_QUERY_KEYS.detail(planId), result.plan);
      queryClient.setQueryData(PLANS_QUERY_KEYS.warnings(planId), result.warnings);
      void queryClient.invalidateQueries({ queryKey: PLANS_QUERY_KEYS.list });
      void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: GROCERIES_QUERY_KEYS.detail(planId) });
    },
  });
}

export function useSwapSlotDishMutation(planId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slotId, dish }: { slotId: string; dish: PlanSlotDishRef | null }) =>
      apiPatch<{ slot: SlotDTO }>(`/api/v1/plans/${planId}/slots/${slotId}`, {
        dishId: dish?.id ?? null,
      }),
    onMutate: async ({ slotId, dish }) => {
      await queryClient.cancelQueries({ queryKey: PLANS_QUERY_KEYS.detail(planId) });
      const previous = queryClient.getQueryData<PlanDTO>(PLANS_QUERY_KEYS.detail(planId));

      if (previous) {
        queryClient.setQueryData<PlanDTO>(PLANS_QUERY_KEYS.detail(planId), {
          ...previous,
          days: previous.days.map((day) => ({
            ...day,
            slots: day.slots.map((slot) => (slot.id === slotId ? { ...slot, dish } : slot)),
          })),
        });
      }

      return { previous };
    },
    onError: (_, __, context) => {
      if (context?.previous) {
        queryClient.setQueryData(PLANS_QUERY_KEYS.detail(planId), context.previous);
      }
    },
    onSuccess: (result) => {
      queryClient.setQueryData<PlanDTO>(PLANS_QUERY_KEYS.detail(planId), (current) => {
        if (!current) return current;
        const { slot: serverSlot } = result;
        return {
          ...current,
          days: current.days.map((day) =>
            day.dayIndex === serverSlot.dayIndex
              ? {
                  ...day,
                  slots: day.slots.map((s) =>
                    s.id === serverSlot.id
                      ? {
                          id: serverSlot.id,
                          position: serverSlot.position,
                          tag: serverSlot.tag,
                          tagName: serverSlot.tagName,
                          dish: serverSlot.dish,
                        }
                      : s,
                  ),
                }
              : day,
          ),
        };
      });
      void queryClient.invalidateQueries({ queryKey: PLANS_QUERY_KEYS.list });
      void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: GROCERIES_QUERY_KEYS.detail(planId) });
    },
  });
}

export function useRerollPlanSlotMutation(planId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (slotId: string) =>
      apiPost<RerollSlotResponseDTO>(`/api/v1/plans/${planId}/slots/${slotId}/reroll`),
    onSuccess: (result) => {
      queryClient.setQueryData<PlanDTO>(PLANS_QUERY_KEYS.detail(planId), (current) => {
        if (!current) return current;
        const { slot: serverSlot } = result;
        return {
          ...current,
          days: current.days.map((day) =>
            day.dayIndex === serverSlot.dayIndex
              ? {
                  ...day,
                  slots: day.slots.map((s) =>
                    s.id === serverSlot.id
                      ? {
                          id: serverSlot.id,
                          position: serverSlot.position,
                          tag: serverSlot.tag,
                          tagName: serverSlot.tagName,
                          dish: serverSlot.dish,
                        }
                      : s,
                  ),
                }
              : day,
          ),
        };
      });
      void queryClient.invalidateQueries({ queryKey: PLANS_QUERY_KEYS.list });
      void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: GROCERIES_QUERY_KEYS.detail(planId) });
    },
  });
}

export function useRemovePlanSlotMutation(planId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (slotId: string) => apiDelete<void>(`/api/v1/plans/${planId}/slots/${slotId}`),
    onMutate: async (slotId) => {
      await queryClient.cancelQueries({ queryKey: PLANS_QUERY_KEYS.detail(planId) });
      const previous = queryClient.getQueryData<PlanDTO>(PLANS_QUERY_KEYS.detail(planId));

      if (previous) {
        queryClient.setQueryData<PlanDTO>(PLANS_QUERY_KEYS.detail(planId), {
          ...previous,
          days: previous.days.map((day) => ({
            ...day,
            slots: day.slots.filter((s) => s.id !== slotId),
          })),
        });
      }

      return { previous };
    },
    onError: (_, __, context) => {
      if (context?.previous) {
        queryClient.setQueryData(PLANS_QUERY_KEYS.detail(planId), context.previous);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PLANS_QUERY_KEYS.list });
      void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: GROCERIES_QUERY_KEYS.detail(planId) });
    },
  });
}

export function useAddDaySlotMutation(planId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ dayIndex, tagId }: { dayIndex: number; tagId: string }) =>
      apiPost<{ slot: SlotDTO }>(`/api/v1/plans/${planId}/days/${dayIndex}/slots`, { tagId }),
    onSuccess: (result) => {
      queryClient.setQueryData<PlanDTO>(PLANS_QUERY_KEYS.detail(planId), (current) => {
        if (!current) return current;
        const { slot: added } = result;
        return {
          ...current,
          days: current.days.map((day) => {
            if (day.dayIndex !== added.dayIndex) return day;
            const nextSlots = [
              ...day.slots,
              {
                id: added.id,
                position: added.position,
                tag: added.tag,
                tagName: added.tagName,
                dish: added.dish,
              },
            ].sort((a, b) => a.position - b.position);
            return { ...day, slots: nextSlots };
          }),
        };
      });
      void queryClient.invalidateQueries({ queryKey: PLANS_QUERY_KEYS.list });
      void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: GROCERIES_QUERY_KEYS.detail(planId) });
    },
  });
}
