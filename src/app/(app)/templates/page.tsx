import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TemplatesView } from "@/components/features/templates/TemplatesView";
import { APP_NAME } from "@/lib/constants";
import { listTemplates } from "@/lib/services/templates.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Templates · ${APP_NAME}`,
};

export default async function TemplatesPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const initialTemplates = await listTemplates(supabase, user.id);

  return <TemplatesView initialTemplates={initialTemplates} />;
}
