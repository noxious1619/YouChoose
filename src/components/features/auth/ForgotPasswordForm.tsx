"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Banner } from "@/components/ui/Banner";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { getPublicEnv } from "@/lib/env";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { forgotPasswordSchema } from "@/lib/validation/auth";

type ForgotInput = z.input<typeof forgotPasswordSchema>;
type ForgotOutput = z.output<typeof forgotPasswordSchema>;

export function ForgotPasswordForm() {
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotInput, unknown, ForgotOutput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotOutput) {
    const supabase = createSupabaseBrowserClient();
    const baseOrigin =
      typeof window !== "undefined" ? window.location.origin : getPublicEnv().NEXT_PUBLIC_SITE_URL;

    // Intentionally ignore account-existence differences to prevent email enumeration (docs/01 S3).
    await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${baseOrigin}/auth/callback?next=/reset-password`,
    });

    setSubmitted(true);
  }

  return (
    <Card padding="lg" className="w-full max-w-[420px]">
      <Link
        href="/login"
        className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-small font-bold text-sky-ink hover:underline focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
      >
        <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={2.5} />
        <span>Back to log in</span>
      </Link>

      <div className="mb-6 flex flex-col items-center text-center">
        <BrandLogo variant="mark" size="lg" />
        <h1 className="mt-4 text-h1 font-extrabold text-eel text-balance">Reset your password</h1>
        <p className="mt-1.5 text-body text-wolf">
          Enter your email and we&apos;ll send a reset link.
        </p>
      </div>

      {submitted ? (
        <Banner tone="success" title="Check your email">
          If an account exists, we&apos;ve sent a link.
        </Banner>
      ) : null}

      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
        className="mt-4 space-y-4"
      >
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          rightAdornment={<Mail aria-hidden="true" className="size-5" strokeWidth={2.25} />}
          error={errors.email?.message}
          {...register("email")}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={isSubmitting}
          rightIcon={<ArrowRight aria-hidden="true" className="size-5" strokeWidth={2.5} />}
        >
          Send reset link
        </Button>
      </form>

      <p className="mt-6 text-center text-small text-wolf">
        Remember your password?{" "}
        <Link
          href="/login"
          className="font-bold text-sky-ink hover:underline focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
        >
          Log in
        </Link>
      </p>
    </Card>
  );
}
