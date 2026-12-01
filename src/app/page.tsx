import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * First authenticated entry route per docs/05 §3.2 & docs/01 F1:
 * unauthenticated -> `/login`; 0 dishes -> `/dishes`; >= 1 dish -> `/plans`.
 */
export default async function HomeRedirectPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { count } = await supabase
    .from("dishes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  if (!count || count === 0) {
    redirect("/dishes");
  }

  redirect("/plans");
}
