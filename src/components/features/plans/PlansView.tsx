"use client";

import { CalendarDays, Plus, UtensilsCrossed } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DeletePlanDialog } from "@/components/features/plans/DeletePlanDialog";
import { PlanCard } from "@/components/features/plans/PlanCard";
import { RenamePlanDialog } from "@/components/features/plans/RenamePlanDialog";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/components/ui/Toaster";
import { useDeletePlanMutation, usePlansQuery } from "@/hooks/usePlans";
import { ApiClientError } from "@/lib/api/fetcher";
import { APP_NAME, LIMITS } from "@/lib/constants";
import type { PlanSummaryDTO } from "@/types/api";

export function PlansSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }, (_, idx) => (
        <Card key={idx} className="space-y-3">
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
        </Card>
      ))}
    </div>
  );
}

/**
 * Saved meal plans list (`S8`, docs/01 §6, docs/04 §7.5, docs/07 #5/#6/#14).
 */
export function PlansView({
  initialPlans,
  hasDishes,
}: {
  initialPlans: PlanSummaryDTO[];
  hasDishes: boolean;
}) {
  const router = useRouter();
  const { data: plans = initialPlans, isLoading, isError, refetch } = usePlansQuery(initialPlans);
  const deletePlan = useDeletePlanMutation();

  const [renamingPlan, setRenamingPlan] = useState<PlanSummaryDTO | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<PlanSummaryDTO | null>(null);

  const atLimit = plans.length >= LIMITS.PLANS_PER_USER_MAX;

  async function handleConfirmDelete() {
    if (!deletingPlan) return;
    try {
      await deletePlan.mutateAsync(deletingPlan.id);
      setDeletingPlan(null);
      toast.success("Plan deleted");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Couldn't delete plan. Try again.");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Your plans"
        countBadge={plans.length}
        actions={
          plans.length > 0 ? (
            <div className="hidden md:block">
              <Button
                variant="primary"
                leftIcon={<Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />}
                disabled={atLimit}
                onClick={() => router.push("/plans/new")}
              >
                New plan
              </Button>
            </div>
          ) : undefined
        }
      />

      {atLimit ? (
        <Banner tone="warning" title="Plan limit reached">
          You&apos;ve reached the limit of {LIMITS.PLANS_PER_USER_MAX} plans. Delete one to add
          another.
        </Banner>
      ) : null}

      {isError ? (
        <Banner
          tone="error"
          title="Couldn't load your plans"
          action={
            <Button variant="secondary" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Check your connection and try again.
        </Banner>
      ) : null}

      {isLoading ? (
        <PlansSkeleton />
      ) : plans.length === 0 && !hasDishes ? (
        <Card>
          <EmptyState
            hue="sun"
            icon={<UtensilsCrossed aria-hidden="true" className="size-10" strokeWidth={2.25} />}
            title="Add a few dishes first"
            body="Plans are built from your dishes."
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
      ) : plans.length === 0 ? (
        <Card>
          <EmptyState
            hue="sky"
            icon={<CalendarDays aria-hidden="true" className="size-10" strokeWidth={2.25} />}
            title="Plan your first week"
            body={`Pick a template and ${APP_NAME} fills each day for you.`}
            action={
              <Button
                variant="primary"
                size="lg"
                leftIcon={<Plus aria-hidden="true" className="size-5" strokeWidth={2.5} />}
                onClick={() => router.push("/plans/new")}
              >
                New plan
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              onOpen={(item) => router.push(`/plans/${item.id}`)}
              onRename={(item) => setRenamingPlan(item)}
              onDelete={(item) => setDeletingPlan(item)}
            />
          ))}
        </div>
      )}

      {/* Mobile floating action button above bottom nav (< 768 px, docs/04 §6.2) */}
      {plans.length > 0 ? (
        <button
          type="button"
          aria-label="New plan"
          disabled={atLimit}
          onClick={() => router.push("/plans/new")}
          className="fixed right-4 bottom-24 z-20 inline-flex size-14 items-center justify-center rounded-full border-2 border-leaf-depth bg-leaf-face text-leaf-on shadow-depth-leaf transition-[transform,box-shadow,filter] duration-instant ease-press hover:brightness-[1.04] focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 active:translate-y-[4px] active:shadow-none disabled:cursor-not-allowed disabled:border-disabled-depth disabled:bg-disabled-face disabled:text-hare disabled:shadow-depth-secondary md:hidden"
        >
          <Plus aria-hidden="true" className="size-7" strokeWidth={2.5} />
        </button>
      ) : null}

      <RenamePlanDialog
        planId={renamingPlan?.id ?? null}
        currentName={renamingPlan?.name ?? ""}
        open={Boolean(renamingPlan)}
        onOpenChange={(open) => {
          if (!open) setRenamingPlan(null);
        }}
      />

      <DeletePlanDialog
        planName={deletingPlan?.name ?? null}
        open={Boolean(deletingPlan)}
        onOpenChange={(open) => {
          if (!open) setDeletingPlan(null);
        }}
        isDeleting={deletePlan.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
