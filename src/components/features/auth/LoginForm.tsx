"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { GoogleAuthButton } from "@/components/features/auth/GoogleAuthButton";
import { Banner } from "@/components/ui/Banner";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toaster";
import { APP_NAME } from "@/lib/constants";
import { getPublicEnv } from "@/lib/env";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { loginSchema, sanitizeNextPath } from "@/lib/validation/auth";

type LoginInput = z.input<typeof loginSchema>;
type LoginOutput = z.output<typeof loginSchema>;

export interface LoginFormProps {
  nextPath: string;
  initialCallbackError?: boolean;
}

export function LoginForm({ nextPath, initialCallbackError = false }: LoginFormProps) {
  const router = useRouter();
  const safeNext = sanitizeNextPath(nextPath);
  const [authError, setAuthError] = useState<string | null>(
    initialCallbackError ? "We couldn't finish signing you in. Please try again." : null,
  );
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput, unknown, LoginOutput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginOutput) {
    setAuthError(null);
    setUnconfirmedEmail(null);

    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("confirm") || error.code === "email_not_confirmed") {
        setUnconfirmedEmail(values.email);
        setAuthError("Confirm your email first.");
      } else {
        setAuthError("Email or password is incorrect.");
      }
      return;
    }

    router.replace(safeNext);
    router.refresh();
  }

  async function handleResendEmail() {
    if (!unconfirmedEmail) return;
    setResending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const baseOrigin =
        typeof window !== "undefined"
          ? window.location.origin
          : getPublicEnv().NEXT_PUBLIC_SITE_URL;
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: unconfirmedEmail,
        options: {
          emailRedirectTo: `${baseOrigin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        },
      });
      if (error) {
        toast.error("Couldn't resend confirmation email. Try again shortly.");
      } else {
        toast.success("Confirmation link sent.");
      }
    } finally {
      setResending(false);
    }
  }

  return (
    <Card padding="lg" className="w-full max-w-[420px]">
      <div className="mb-6 flex flex-col items-center text-center">
        <BrandLogo variant="lockup" layout="stacked" size="lg" />
        <h1 className="sr-only">Log in to {APP_NAME}</h1>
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
          autoComplete="current-password"
          placeholder="Enter your password"
          showPasswordToggle
          error={errors.password?.message}
          {...register("password")}
        />

        {authError ? (
          <Banner
            tone={unconfirmedEmail ? "warning" : "error"}
            action={
              unconfirmedEmail ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={resending}
                  onClick={() => {
                    void handleResendEmail();
                  }}
                >
                  Resend email
                </Button>
              ) : undefined
            }
          >
            {authError}
          </Banner>
        ) : null}

        <Button type="submit" variant="primary" size="lg" fullWidth loading={isSubmitting}>
          Log in
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-small font-bold text-wolf">
        <div className="h-0.5 flex-1 bg-swan" />
        <span>or</span>
        <div className="h-0.5 flex-1 bg-swan" />
      </div>

      <GoogleAuthButton nextPath={safeNext} />

      <div className="mt-6 flex flex-col items-center gap-2 text-center text-small font-bold">
        <Link
          href={safeNext !== "/" ? `/signup?next=${encodeURIComponent(safeNext)}` : "/signup"}
          className="inline-flex min-h-11 items-center rounded-md px-3 text-sky-ink hover:underline focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
        >
          New here? Create account
        </Link>
        <Link
          href="/forgot-password"
          className="inline-flex min-h-11 items-center rounded-md px-3 text-sky-ink hover:underline focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
        >
          Forgot your password?
        </Link>
      </div>
    </Card>
  );
}
