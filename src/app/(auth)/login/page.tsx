import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/features/auth/LoginForm";
import { APP_NAME } from "@/lib/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizeNextPath } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Log in · ${APP_NAME}`,
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/");
  }

  const resolvedParams = await searchParams;
  const nextPath = sanitizeNextPath(resolvedParams.next);
  const initialCallbackError = resolvedParams.error === "auth_callback";

  return <LoginForm nextPath={nextPath} initialCallbackError={initialCallbackError} />;
}
