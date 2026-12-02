import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Banner } from "@/components/ui/Banner";
import { getButtonClassNames } from "@/components/ui/Button";
import { APP_NAME } from "@/lib/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Groceries · ${APP_NAME}`,
};

export default async function GroceriesShortcutPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: latestPlan, error: planError } = await supabase
    .from("meal_plans")
    .select("id")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (planError) {
    return (
      <div className="space-y-5">
        <PageHeader title="Groceries" />
        <Banner
          tone="error"
          title="Couldn't load your groceries"
          action={
            <Link
              href="/groceries"
              className={getButtonClassNames({ variant: "secondary", size: "sm" })}
            >
              Try again
            </Link>
          }
        >
          Check your connection and try again.
        </Banner>
      </div>
    );
  }

  if (latestPlan?.id) {
    redirect(`/plans/${latestPlan.id}/groceries`);
  }

  redirect("/plans");
}
