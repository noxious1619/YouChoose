import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TagsView } from "@/components/features/tags/TagsView";
import { APP_NAME } from "@/lib/constants";
import { listTags } from "@/lib/services/tags.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Tags · ${APP_NAME}`,
};

export default async function TagsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const initialTags = await listTags(supabase, user.id);

  return <TagsView initialTags={initialTags} />;
}
