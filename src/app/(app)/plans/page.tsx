import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlansView } from "@/components/features/plans/PlansView";
import { APP_NAME } from "@/lib/constants";
import { listPlans } from "@/lib/services/plans.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Your plans · ${APP_NAME}`,
};

export default async function PlansPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const [initialPlans, dishCountResult] = await Promise.all([
    listPlans(supabase, user.id),
    supabase.from("dishes").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);

  const hasDishes = (dishCountResult.count ?? 0) > 0;

  return <PlansView initialPlans={initialPlans} hasDishes={hasDishes} />;
}
