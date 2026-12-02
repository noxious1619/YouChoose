"use client";

import { Copy, RotateCcw, ShoppingBasket } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { GroceryRow } from "@/components/features/groceries/GroceryRow";
import { PlanTimeframePill } from "@/components/features/plans/PlanTimeframePill";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PeopleToggle } from "@/components/ui/PeopleToggle";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { toast } from "@/components/ui/Toaster";
import {
  useGroceryChecklistController,
  useGroceryPeopleMutation,
  usePlanGroceryQuery,
} from "@/hooks/useGroceries";
import { usePlanQuery } from "@/hooks/usePlans";
import { APP_NAME } from "@/lib/constants";
import { formatDateRangeLabel } from "@/lib/domain/dates";
import { formatGroceryCopyList } from "@/lib/domain/format";
import type { GroceryDTO, PlanDTO } from "@/types/api";

export function GroceriesSkeleton() {
  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-5 w-40" />
      </Card>
      <Card className="space-y-3">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </Card>
    </div>
  );
}

/**
 * Gross Grocery Aggregator screen (`S11`, `AC-GRO-01`..`10`, docs/04 §7.8, docs/07 #1/#2/#3/#16).
 */
export function GroceriesView({
  planId,
  initialPlan,
  initialGrocery,
}: {
  planId: string;
  initialPlan: PlanDTO;
  initialGrocery: GroceryDTO;
}) {
  const router = useRouter();
  const { data: plan = initialPlan } = usePlanQuery(planId, initialPlan);
  const {
    data: grocery = initialGrocery,
    isLoading,
    isError,
    refetch,
  } = usePlanGroceryQuery(planId, initialGrocery);

  const peopleMutation = useGroceryPeopleMutation(planId);
  const checklist = useGroceryChecklistController(planId);

  const [isScalingFlash, setIsScalingFlash] = useState(false);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const { uncheckedItems, checkedItems } = useMemo(() => {
    const unchecked = [];
    const checked = [];
    for (const item of grocery.items) {
      if (item.checked) {
        checked.push(item);
      } else {
        unchecked.push(item);
      }
    }
    return { uncheckedItems: unchecked, checkedItems: checked };
  }, [grocery.items]);

  const dateRange = formatDateRangeLabel(plan.startDate, plan.endDate);
  const peopleLabel = `${grocery.peopleCount} ${grocery.peopleCount === 1 ? "person" : "people"}`;
  const itemCountLabel = `${grocery.items.length} ${grocery.items.length === 1 ? "item" : "items"}`;

  function handlePeopleChange(nextPeople: number) {
    if (nextPeople === grocery.peopleCount) return;

    if (flashTimerRef.current !== null) {
      clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }

    setIsScalingFlash(false);
    requestAnimationFrame(() => {
      setIsScalingFlash(true);
      flashTimerRef.current = window.setTimeout(() => {
        setIsScalingFlash(false);
        flashTimerRef.current = null;
      }, 450);
    });

    peopleMutation.mutate(nextPeople);
  }

  async function handleCopyList() {
    const formatted = formatGroceryCopyList(plan.name, grocery.peopleCount, grocery.items);
    if (formatted === null) {
      toast.info("Everything is checked off");
      return;
    }

    try {
      await navigator.clipboard.writeText(formatted);
      toast.success("List copied");
    } catch {
      toast.error("Couldn't copy the list. Try again.");
    }
  }

  const hasEmptyPlan = grocery.stats.filledSlots === 0 || grocery.items.length === 0;

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <PageHeader
          title={plan.name}
          backHref="/plans"
          backLabel="Back to plans"
          className="mb-0"
        />

        <div className="flex flex-wrap items-center gap-2.5 pl-0 md:pl-14">
          <PlanTimeframePill timeframe={plan.timeframe} />
          <span className="text-small font-bold text-wolf">
            {dateRange} · {peopleLabel}
          </span>
        </div>
      </div>

      <Tabs
        value="groceries"
        onValueChange={(next) => {
          if (next === "schedule") {
            router.push(`/plans/${plan.id}`);
          }
        }}
      >
        <TabsList ariaLabel="Plan sections">
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="groceries">Groceries</TabsTrigger>
        </TabsList>
      </Tabs>

      {isError ? (
        <Banner
          tone="error"
          title="Couldn't refresh groceries"
          action={
            <Button variant="secondary" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Showing your last loaded list.
        </Banner>
      ) : null}

      {isLoading ? (
        <GroceriesSkeleton />
      ) : hasEmptyPlan ? (
        <Card>
          <EmptyState
            hue="sky"
            icon={<ShoppingBasket aria-hidden="true" className="size-10" strokeWidth={2.25} />}
            title="Nothing to buy yet"
            body="Pick dishes for your meals first."
            action={
              <Button variant="primary" size="lg" onClick={() => router.push(`/plans/${plan.id}`)}>
                Back to schedule
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-5">
          <Card className="space-y-4 md:sticky md:top-3 md:z-20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <span className="text-body font-extrabold text-eel">People</span>
                <p className="text-small font-bold text-wolf">
                  {itemCountLabel} for {peopleLabel}
                </p>
              </div>
              <Button
                variant="secondary"
                size="md"
                leftIcon={<Copy aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                onClick={() => void handleCopyList()}
              >
                Copy list
              </Button>
            </div>

            <PeopleToggle
              value={grocery.peopleCount}
              onChange={handlePeopleChange}
              ariaLabel="People count"
            />
          </Card>

          <Card className="space-y-2">
            <div className="flex items-center justify-between gap-2 pb-1">
              <h2 className="text-h2 font-extrabold text-eel">To buy</h2>
              <span className="text-small font-extrabold text-wolf">{uncheckedItems.length}</span>
            </div>

            {uncheckedItems.length === 0 ? (
              <p className="py-4 text-center text-small font-bold text-wolf">
                Everything is checked off.
              </p>
            ) : (
              <div className="divide-y divide-swan">
                {uncheckedItems.map((item) => (
                  <GroceryRow
                    key={item.key}
                    item={item}
                    flashOnScale={isScalingFlash}
                    onToggle={() => checklist.toggleItem(item.key)}
                  />
                ))}
              </div>
            )}
          </Card>

          {checkedItems.length > 0 ? (
            <Card className="space-y-2 bg-polar/60">
              <div className="flex items-center justify-between gap-2 pb-1">
                <h2 className="text-h2 font-extrabold text-wolf">Got it ({checkedItems.length})</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<RotateCcw aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                  onClick={checklist.uncheckAll}
                >
                  Uncheck all
                </Button>
              </div>

              <div className="divide-y divide-swan">
                {checkedItems.map((item) => (
                  <GroceryRow
                    key={item.key}
                    item={item}
                    flashOnScale={false}
                    onToggle={() => checklist.toggleItem(item.key)}
                  />
                ))}
              </div>
            </Card>
          ) : null}

          <p className="pb-2 text-center text-small font-semibold text-wolf">
            Totals only. {APP_NAME} doesn&apos;t track what you already have.
          </p>
        </div>
      )}
    </div>
  );
}
