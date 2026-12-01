import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/features/shell/AppShell";
import { mapProfileToMeDTO } from "@/lib/api/mappers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  const initialUser = mapProfileToMeDTO(user, profile);

  return <AppShell initialUser={initialUser}>{children}</AppShell>;
}
