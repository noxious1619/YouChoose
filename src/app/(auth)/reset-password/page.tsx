import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/features/auth/ResetPasswordForm";
import { APP_NAME } from "@/lib/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Reset password · ${APP_NAME}`,
};

export default async function ResetPasswordPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  // Recovery link via /auth/callback establishes a verified session; direct access without one redirects (01 S4).
  if (error || !user) {
    redirect("/forgot-password");
  }

  return <ResetPasswordForm />;
}
