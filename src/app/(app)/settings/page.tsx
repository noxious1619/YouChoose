import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsView } from "@/components/features/settings/SettingsView";
import { APP_NAME } from "@/lib/constants";
import { getMe } from "@/lib/services/account.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Settings · ${APP_NAME}`,
};

export default async function SettingsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const initialMe = await getMe(supabase, user);

  return <SettingsView initialMe={initialMe} />;
}
