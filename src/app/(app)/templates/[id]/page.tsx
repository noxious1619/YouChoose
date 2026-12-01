import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { TemplateEditor } from "@/components/features/templates/TemplateEditor";
import { AppError } from "@/lib/api/errors";
import { APP_NAME } from "@/lib/constants";
import { listTags } from "@/lib/services/tags.service";
import { getTemplateById } from "@/lib/services/templates.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Edit template · ${APP_NAME}`,
};

export default async function EditTemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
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

  let template;
  try {
    template = await getTemplateById(supabase, user.id, id);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  const initialTags = await listTags(supabase, user.id);

  return <TemplateEditor mode="edit" initialTags={initialTags} initialTemplate={template} />;
}
