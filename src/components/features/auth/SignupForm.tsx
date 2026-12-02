"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { GoogleAuthButton } from "@/components/features/auth/GoogleAuthButton";
import { Banner } from "@/components/ui/Banner";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button, getButtonClassNames } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toaster";
import { APP_NAME } from "@/lib/constants";
import { getPublicEnv } from "@/lib/env";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { sanitizeNextPath, signupSchema } from "@/lib/validation/auth";

type SignupInput = z.input<typeof signupSchema>;
type SignupOutput = z.output<typeof signupSchema>;

export function SignupForm({ nextPath = "/" }: { nextPath?: string }) {
  const router = useRouter();
  const safeNext = sanitizeNextPath(nextPath);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput, unknown, SignupOutput>({
    resolver: zodResolver(signupSchema),
    defaultValues: { displayName: "", email: "", password: "" },
  });

  async function onSubmit(values: SignupOutput) {
    setServerError(null);

    const supabase = createSupabaseBrowserClient();
    const baseOrigin =
      typeof window !== "undefined" ? window.location.origin : getPublicEnv().NEXT_PUBLIC_SITE_URL;

    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        emailRedirectTo: `${baseOrigin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        data: values.displayName ? { display_name: values.displayName } : undefined,
      },
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already registered") || error.code === "user_already_exists") {
        setServerError("That email already has an account. Log in instead.");
      } else {
        setServerError("Couldn't create your account right now. Please try again.");
      }
      return;
    }

    if (!data.session) {
      setPendingConfirmationEmail(values.email);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  async function handleResend() {
    if (!pendingConfirmationEmail) return;
    setResending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const baseOrigin =
        typeof window !== "undefined"
          ? window.location.origin
          : getPublicEnv().NEXT_PUBLIC_SITE_URL;
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingConfirmationEmail,
        options: {
          emailRedirectTo: `${baseOrigin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        },
      });
      if (error) {
        toast.error("Couldn't resend email right now. Try again shortly.");
      } else {
        toast.success("Confirmation link sent.");
      }
    } finally {
      setResending(false);
    }
  }

  if (pendingConfirmationEmail) {
    return (
      <Card padding="lg" className="w-full max-w-[420px]">
        <h1 className="sr-only">Check your inbox</h1>
        <EmptyState
          hue="leaf"
          icon={<Mail aria-hidden="true" className="size-10" strokeWidth={2.25} />}
          title="Check your inbox"
          body={`We sent a confirmation link to ${pendingConfirmationEmail}. Open it to finish setting up your account.`}
          className="py-4"
          action={
            <Link
              href="/login"
              className={getButtonClassNames({ variant: "primary", size: "lg", fullWidth: true })}
            >
              Back to log in
            </Link>
          }
          secondaryAction={
            <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              loading={resending}
              onClick={() => {
                void handleResend();
              }}
            >
              Resend email
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <Card padding="lg" className="w-full max-w-[420px]">
      <div className="mb-6 flex flex-col items-center text-center">
        <BrandLogo variant="lockup" layout="stacked" size="lg" />
        <h1 className="sr-only">Create your {APP_NAME} account</h1>
        <p className="mt-2 text-body text-wolf">Plan meals. Shop once.</p>
      </div>

      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
        className="space-y-4"
      >
        <Input
          label="Display name"
          labelSuffix="(optional)"
          type="text"
          autoComplete="name"
          placeholder="e.g., Ananya"
          error={errors.displayName?.message}
          {...register("displayName")}
        />

        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register("email")}
        />

        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Create a password"
          showPasswordToggle
          helperText="Use at least 8 characters."
          error={errors.password?.message}
          {...register("password")}
        />

        {serverError ? <Banner tone="error">{serverError}</Banner> : null}

        <Button type="submit" variant="primary" size="lg" fullWidth loading={isSubmitting}>
          Create account
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-small font-bold text-wolf">
        <div className="h-0.5 flex-1 bg-swan" />
        <span>or</span>
        <div className="h-0.5 flex-1 bg-swan" />
      </div>

      <GoogleAuthButton nextPath={safeNext} />

      <div className="mt-6 flex justify-center text-small font-bold">
        <Link
          href={safeNext !== "/" ? `/login?next=${encodeURIComponent(safeNext)}` : "/login"}
          className="inline-flex min-h-11 items-center rounded-md px-3 text-sky-ink hover:underline focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
        >
          Already have an account? Log in
        </Link>
      </div>
    </Card>
  );
}
