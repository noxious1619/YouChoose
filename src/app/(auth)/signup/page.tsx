import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/features/auth/SignupForm";
import { APP_NAME } from "@/lib/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizeNextPath } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Create account · ${APP_NAME}`,
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/");
  }

  const resolvedParams = await searchParams;
  return <SignupForm nextPath={sanitizeNextPath(resolvedParams.next)} />;
}
