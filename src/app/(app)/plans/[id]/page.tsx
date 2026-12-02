import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PlanScheduleView } from "@/components/features/plans/PlanScheduleView";
import { AppError } from "@/lib/api/errors";
import { APP_NAME } from "@/lib/constants";
import { listDishes } from "@/lib/services/dishes.service";
import { getPlanById } from "@/lib/services/plans.service";
import { listTags } from "@/lib/services/tags.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Meal plan · ${APP_NAME}`,
};

export default async function PlanDetailPage({ params }: { params: Promise<{ id: string }> }) {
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

  let data: [
    Awaited<ReturnType<typeof getPlanById>>,
    Awaited<ReturnType<typeof listDishes>>,
    Awaited<ReturnType<typeof listTags>>,
  ];
  try {
    data = await Promise.all([
      getPlanById(supabase, user.id, parsedId.data),
      listDishes(supabase, user.id, {}),
      listTags(supabase, user.id),
    ]);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  const [plan, initialDishes, initialTags] = data;

  return (
    <PlanScheduleView
      planId={plan.id}
      initialPlan={plan}
      initialDishes={initialDishes}
      initialTags={initialTags}
    />
  );
}
