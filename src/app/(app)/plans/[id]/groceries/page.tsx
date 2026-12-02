import { ArrowLeft, ShoppingBasket } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PlanTimeframePill } from "@/components/features/plans/PlanTimeframePill";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { AppError } from "@/lib/api/errors";
import { APP_NAME } from "@/lib/constants";
import { formatDateRangeLabel } from "@/lib/domain/dates";
import { getPlanById } from "@/lib/services/plans.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Groceries · ${APP_NAME}`,
};

export default async function PlanGroceriesPlaceholderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  let plan: Awaited<ReturnType<typeof getPlanById>>;
  try {
    plan = await getPlanById(supabase, user.id, parsedId.data);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  const peopleLabel = `${plan.peopleCount} ${plan.peopleCount === 1 ? "person" : "people"}`;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <PageHeader
          title={plan.name}
          backHref={`/plans/${plan.id}`}
          backLabel="Back to schedule"
          className="mb-0"
        />
        <div className="flex flex-wrap items-center gap-2.5 pl-0 md:pl-14">
          <PlanTimeframePill timeframe={plan.timeframe} />
          <span className="text-small font-bold text-wolf">
            {formatDateRangeLabel(plan.startDate, plan.endDate)} · {peopleLabel}
          </span>
        </div>
      </div>

      <Card>
        <EmptyState
          hue="teal"
          icon={<ShoppingBasket aria-hidden="true" className="size-10" strokeWidth={2.25} />}
          title="Groceries coming next"
          body="Gross ingredient aggregation and People scaling arrive in Phase 7."
          action={
            <Link
              href={`/plans/${plan.id}`}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border-2 border-leaf-depth bg-leaf-face px-5 text-button font-extrabold text-leaf-on shadow-depth-leaf transition-[transform,box-shadow,filter] duration-instant ease-press hover:brightness-[1.04] focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 active:translate-y-[4px] active:shadow-none"
            >
              <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={2.5} />
              <span>Back to schedule</span>
            </Link>
          }
        />
      </Card>
    </div>
  );
}
