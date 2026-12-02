import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { GroceriesView } from "@/components/features/groceries/GroceriesView";
import { AppError } from "@/lib/api/errors";
import { APP_NAME } from "@/lib/constants";
import { getPlanGrocery } from "@/lib/services/groceries.service";
import { getPlanById } from "@/lib/services/plans.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Groceries · ${APP_NAME}`,
};

export default async function PlanGroceriesPage({ params }: { params: Promise<{ id: string }> }) {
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
  let grocery: Awaited<ReturnType<typeof getPlanGrocery>>;
  try {
    [plan, grocery] = await Promise.all([
      getPlanById(supabase, user.id, parsedId.data),
      getPlanGrocery(supabase, user.id, parsedId.data),
    ]);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  return <GroceriesView planId={plan.id} initialPlan={plan} initialGrocery={grocery} />;
}
