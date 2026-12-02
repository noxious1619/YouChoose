"use client";

import { useCallback, useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/Toaster";
import { GROCERIES_QUERY_KEYS } from "@/hooks/grocery-keys";
import { PLANS_QUERY_KEYS } from "@/hooks/usePlans";
import { apiGet, apiPatch, apiPut } from "@/lib/api/fetcher";
import type { CheckedGroceryKeysDTO, GroceryDTO, PlanDTO, PlanSummaryDTO } from "@/types/api";

export { GROCERIES_QUERY_KEYS } from "@/hooks/grocery-keys";

const PEOPLE_SYNC_DEBOUNCE_MS = 150;
const CHECKED_SYNC_DEBOUNCE_MS = 400;

/**
 * Pure client rescaler matching server integer-milli scaling (NN-03, NN-06, docs/03 §7.3).
 */
export function rescaleGroceryDTO(grocery: GroceryDTO, nextPeopleCount: number): GroceryDTO {
  return {
    ...grocery,
    peopleCount: nextPeopleCount,
    items: grocery.items.map((item) => {
      if (item.unit === "pinch" || item.baseQuantity === null) {
        return { ...item, quantity: null };
      }
      const scaledMilli = Math.round(item.baseQuantity * 1000) * nextPeopleCount;
      return { ...item, quantity: scaledMilli / 1000 };
    }),
  };
}

function applyCheckedKeys(grocery: GroceryDTO, checkedKeys: ReadonlySet<string>): GroceryDTO {
  return {
    ...grocery,
    items: grocery.items.map((item) => ({
      ...item,
      checked: checkedKeys.has(item.key),
    })),
  };
}

/**
 * Loads aggregated gross grocery data for an open meal plan.
 */
export function usePlanGroceryQuery(planId: string, initialData?: GroceryDTO) {
  return useQuery({
    queryKey: GROCERIES_QUERY_KEYS.detail(planId),
    queryFn: () => apiGet<GroceryDTO>(`/api/v1/plans/${planId}/grocery`),
    initialData,
    enabled: Boolean(planId),
  });
}

interface PeopleSnapshots {
  grocery?: GroceryDTO;
  plan?: PlanDTO;
  list?: PlanSummaryDTO[];
}

/**
 * Optimistically rescales the cached grocery list immediately and persists `peopleCount` via
 * `PATCH /api/v1/plans/[id]` using coalesced + serialized writes so rapid toggles never
 * overwrite newer counts out of order in Postgres, rolling back with a toast on failure.
 */
export function useGroceryPeopleMutation(planId: string) {
  const queryClient = useQueryClient();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);
  const inFlightRef = useRef(false);
  const pendingPeopleRef = useRef<number | null>(null);
  const queuedAfterInFlightRef = useRef<number | null>(null);
  const baselineRef = useRef<PeopleSnapshots | null>(null);

  const restoreBaseline = useCallback(() => {
    const snap = baselineRef.current;
    baselineRef.current = null;
    if (!snap) return;
    if (snap.grocery) {
      queryClient.setQueryData(GROCERIES_QUERY_KEYS.detail(planId), snap.grocery);
    }
    if (snap.plan) {
      queryClient.setQueryData(PLANS_QUERY_KEYS.detail(planId), snap.plan);
    }
    if (snap.list) {
      queryClient.setQueryData(PLANS_QUERY_KEYS.list, snap.list);
    }
  }, [planId, queryClient]);

  const dispatchRef = useRef<(peopleCount: number) => void>(() => {});

  const persistMutation = useMutation({
    mutationFn: ({ peopleCount }: { peopleCount: number; seq: number }) =>
      apiPatch<PlanDTO>(`/api/v1/plans/${planId}`, { peopleCount }),
    onSuccess: (updatedPlan, variables) => {
      if (queuedAfterInFlightRef.current !== null || pendingPeopleRef.current !== null) {
        return;
      }
      if (variables.seq !== seqRef.current) {
        return;
      }
      baselineRef.current = null;
      queryClient.setQueryData(PLANS_QUERY_KEYS.detail(planId), updatedPlan);
      void queryClient.invalidateQueries({ queryKey: PLANS_QUERY_KEYS.list });
    },
    onError: (_, variables) => {
      if (queuedAfterInFlightRef.current !== null || pendingPeopleRef.current !== null) {
        return;
      }
      if (variables.seq !== seqRef.current) {
        return;
      }
      restoreBaseline();
      toast.error("Couldn't save People count. Reverted.");
    },
    onSettled: () => {
      inFlightRef.current = false;
      const queued = queuedAfterInFlightRef.current;
      if (queued !== null) {
        queuedAfterInFlightRef.current = null;
        dispatchRef.current(queued);
      }
    },
  });

  const { mutate: executePatch, isPending } = persistMutation;

  const dispatchPatch = useCallback(
    (peopleCount: number) => {
      pendingPeopleRef.current = null;
      if (inFlightRef.current) {
        queuedAfterInFlightRef.current = peopleCount;
        return;
      }
      inFlightRef.current = true;
      const seq = ++seqRef.current;
      executePatch({ peopleCount, seq });
    },
    [executePatch],
  );

  useEffect(() => {
    dispatchRef.current = dispatchPatch;
  }, [dispatchPatch]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null && pendingPeopleRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
        dispatchPatch(pendingPeopleRef.current);
      }
    };
  }, [dispatchPatch]);

  const mutate = useCallback(
    (nextPeopleCount: number) => {
      void queryClient.cancelQueries({ queryKey: GROCERIES_QUERY_KEYS.detail(planId) });
      void queryClient.cancelQueries({ queryKey: PLANS_QUERY_KEYS.detail(planId) });
      void queryClient.cancelQueries({ queryKey: PLANS_QUERY_KEYS.list });

      const currentGrocery = queryClient.getQueryData<GroceryDTO>(
        GROCERIES_QUERY_KEYS.detail(planId),
      );
      const currentPlan = queryClient.getQueryData<PlanDTO>(PLANS_QUERY_KEYS.detail(planId));
      const currentList = queryClient.getQueryData<PlanSummaryDTO[]>(PLANS_QUERY_KEYS.list);

      if (baselineRef.current === null) {
        baselineRef.current = {
          grocery: currentGrocery,
          plan: currentPlan,
          list: currentList,
        };
      }

      if (currentGrocery) {
        queryClient.setQueryData<GroceryDTO>(
          GROCERIES_QUERY_KEYS.detail(planId),
          rescaleGroceryDTO(currentGrocery, nextPeopleCount),
        );
      }

      if (currentPlan) {
        queryClient.setQueryData<PlanDTO>(PLANS_QUERY_KEYS.detail(planId), {
          ...currentPlan,
          peopleCount: nextPeopleCount,
        });
      }

      if (currentList) {
        queryClient.setQueryData<PlanSummaryDTO[]>(
          PLANS_QUERY_KEYS.list,
          currentList.map((summary) =>
            summary.id === planId ? { ...summary, peopleCount: nextPeopleCount } : summary,
          ),
        );
      }

      pendingPeopleRef.current = nextPeopleCount;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        if (pendingPeopleRef.current !== null) {
          dispatchPatch(pendingPeopleRef.current);
        }
      }, PEOPLE_SYNC_DEBOUNCE_MS);
    },
    [dispatchPatch, planId, queryClient],
  );

  return {
    mutate,
    isPending,
  };
}

/**
 * Manages optimistic grocery check-offs with 400 ms debounced persistence to
 * `PUT /api/v1/plans/[id]/grocery/checked`, rollback on failure, and flush on unmount.
 */
export function useGroceryChecklistController(planId: string) {
  const queryClient = useQueryClient();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);
  const baselineKeysRef = useRef<string[] | null>(null);
  const pendingKeysRef = useRef<string[] | null>(null);

  const persistMutation = useMutation({
    mutationFn: ({ keys }: { keys: string[]; seq: number; rollbackKeys: string[] }) =>
      apiPut<CheckedGroceryKeysDTO>(`/api/v1/plans/${planId}/grocery/checked`, { keys }),
    onSuccess: (result, variables) => {
      if (variables.seq !== seqRef.current) {
        return;
      }
      baselineKeysRef.current = null;
      const confirmedSet = new Set(result.keys);
      queryClient.setQueryData<GroceryDTO>(GROCERIES_QUERY_KEYS.detail(planId), (current) =>
        current ? applyCheckedKeys(current, confirmedSet) : current,
      );
    },
    onError: (_, variables) => {
      if (variables.seq !== seqRef.current) {
        return;
      }
      const rollbackSet = new Set(variables.rollbackKeys);
      baselineKeysRef.current = null;
      queryClient.setQueryData<GroceryDTO>(GROCERIES_QUERY_KEYS.detail(planId), (current) =>
        current ? applyCheckedKeys(current, rollbackSet) : current,
      );
      toast.error("Couldn't save your check-offs. Please try again.");
    },
  });

  const { mutate: executeCheckedSync, isPending: isSyncing } = persistMutation;

  const flushKeys = useCallback(
    (keys: string[]) => {
      const seq = ++seqRef.current;
      const rollbackKeys = baselineKeysRef.current ?? keys;
      pendingKeysRef.current = null;
      executeCheckedSync({ keys, seq, rollbackKeys });
    },
    [executeCheckedSync],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null && pendingKeysRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
        flushKeys(pendingKeysRef.current);
      }
    };
  }, [flushKeys]);

  const toggleItem = useCallback(
    (key: string) => {
      const current = queryClient.getQueryData<GroceryDTO>(GROCERIES_QUERY_KEYS.detail(planId));
      if (!current) return;

      const currentChecked = current.items.filter((item) => item.checked).map((item) => item.key);
      if (baselineKeysRef.current === null) {
        baselineKeysRef.current = currentChecked;
      }

      const nextSet = new Set(currentChecked);
      if (nextSet.has(key)) {
        nextSet.delete(key);
      } else {
        nextSet.add(key);
      }

      const nextKeys = Array.from(nextSet);
      pendingKeysRef.current = nextKeys;
      queryClient.setQueryData<GroceryDTO>(
        GROCERIES_QUERY_KEYS.detail(planId),
        applyCheckedKeys(current, nextSet),
      );

      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        const latest = pendingKeysRef.current;
        if (latest !== null) {
          flushKeys(latest);
        }
      }, CHECKED_SYNC_DEBOUNCE_MS);
    },
    [flushKeys, planId, queryClient],
  );

  const uncheckAll = useCallback(() => {
    const current = queryClient.getQueryData<GroceryDTO>(GROCERIES_QUERY_KEYS.detail(planId));
    if (!current) return;

    const currentChecked = current.items.filter((item) => item.checked).map((item) => item.key);
    if (currentChecked.length === 0) return;

    if (baselineKeysRef.current === null) {
      baselineKeysRef.current = currentChecked;
    }

    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    pendingKeysRef.current = null;
    queryClient.setQueryData<GroceryDTO>(
      GROCERIES_QUERY_KEYS.detail(planId),
      applyCheckedKeys(current, new Set()),
    );
    flushKeys([]);
  }, [flushKeys, planId, queryClient]);

  return {
    toggleItem,
    uncheckAll,
    isSyncing,
  };
}
