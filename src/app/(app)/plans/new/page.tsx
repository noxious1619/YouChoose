import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NewPlanView } from "@/components/features/plans/NewPlanView";
import { APP_NAME } from "@/lib/constants";
import { listDishes } from "@/lib/services/dishes.service";
import { listPlans } from "@/lib/services/plans.service";
import { listTemplates } from "@/lib/services/templates.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `New plan · ${APP_NAME}`,
};

export default async function NewPlanPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const [initialTemplates, initialDishes, initialPlans] = await Promise.all([
    listTemplates(supabase, user.id),
    listDishes(supabase, user.id, {}),
    listPlans(supabase, user.id),
  ]);

  return (
    <NewPlanView
      initialTemplates={initialTemplates}
      initialDishes={initialDishes}
      initialPlans={initialPlans}
    />
  );
}
