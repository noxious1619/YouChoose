import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TemplateEditor } from "@/components/features/templates/TemplateEditor";
import { APP_NAME } from "@/lib/constants";
import { listTags } from "@/lib/services/tags.service";
import { listTemplates } from "@/lib/services/templates.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `New template · ${APP_NAME}`,
};

export default async function NewTemplatePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const [initialTags, existingTemplates] = await Promise.all([
    listTags(supabase, user.id),
    listTemplates(supabase, user.id),
  ]);

  return (
    <TemplateEditor
      mode="create"
      initialTags={initialTags}
      existingTemplateCount={existingTemplates.length}
    />
  );
}
