"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Banner } from "@/components/ui/Banner";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toaster";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { resetPasswordSchema } from "@/lib/validation/auth";

type ResetInput = z.input<typeof resetPasswordSchema>;
type ResetOutput = z.output<typeof resetPasswordSchema>;

export function ResetPasswordForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetInput, unknown, ResetOutput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  async function onSubmit(values: ResetOutput) {
    setServerError(null);
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.updateUser({
      password: values.password,
    });

    if (error) {
      setServerError("This reset link may have expired. Request a new reset link to continue.");
      return;
    }

    toast.success("Password updated");
    router.replace("/");
    router.refresh();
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
        <h1 className="mt-4 text-h1 font-extrabold text-eel text-balance">Choose a new password</h1>
        <p className="mt-1.5 text-body text-wolf">Enter a new password for your account.</p>
      </div>

      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
        className="space-y-4"
      >
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          placeholder="Enter new password"
          showPasswordToggle
          helperText="Use at least 8 characters."
          error={errors.password?.message}
          {...register("password")}
        />

        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter password"
          showPasswordToggle
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        {serverError ? (
          <Banner
            tone="error"
            action={
              <Link
                href="/forgot-password"
                className="text-small font-bold text-sky-ink hover:underline"
              >
                New reset link
              </Link>
            }
          >
            {serverError}
          </Banner>
        ) : null}

        <Button type="submit" variant="primary" size="lg" fullWidth loading={isSubmitting}>
          Save password
        </Button>
      </form>
    </Card>
  );
}
