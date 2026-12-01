"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Trash2,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { DeleteAccountDialog } from "@/components/features/settings/DeleteAccountDialog";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/components/ui/Toaster";
import { useDeleteAccountMutation, useMeQuery, useUpdateMeMutation } from "@/hooks/useMe";
import { getPublicEnv } from "@/lib/env";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { updateMeSchema } from "@/lib/validation/me";
import type { MeDTO } from "@/types/api";

type UpdateMeInput = z.input<typeof updateMeSchema>;
type UpdateMeOutput = z.output<typeof updateMeSchema>;

/**
 * Settings screen (`S16`, docs/01 §6, docs/04 §7.10, docs/07 #19):
 * Strictly Display name + Save name, Email (read-only), Send password reset email (email accounts only),
 * Sign out, and Danger zone Delete account.
 */
export function SettingsView({ initialMe }: { initialMe: MeDTO }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: me, isLoading, isError, refetch } = useMeQuery(initialMe);
  const updateMe = useUpdateMeMutation();
  const deleteAccount = useDeleteAccountMutation();

  const [sendingReset, setSendingReset] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const profile = me ?? initialMe;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UpdateMeInput, unknown, UpdateMeOutput>({
    resolver: zodResolver(updateMeSchema),
    values: {
      displayName: profile.displayName ?? "",
    },
  });

  async function onSaveName(values: UpdateMeOutput) {
    try {
      await updateMe.mutateAsync({ displayName: values.displayName });
      toast.success("Name saved");
    } catch {
      toast.error("Couldn't save. Your changes are still here — try again.");
    }
  }

  async function handleSendResetEmail() {
    setSendingReset(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const baseOrigin =
        typeof window !== "undefined"
          ? window.location.origin
          : getPublicEnv().NEXT_PUBLIC_SITE_URL;
      const { error } = await supabase.auth.resetPasswordForEmail(profile.email, {
        redirectTo: `${baseOrigin}/auth/callback?next=/reset-password`,
      });
      if (error) {
        toast.error("Couldn't send password reset email. Try again.");
        return;
      }
      setResetSent(true);
      toast.success("Password reset email sent");
    } finally {
      setSendingReset(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      queryClient.clear();
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Couldn't sign out cleanly. Try again.");
      setSigningOut(false);
    }
  }

  async function handleDeleteAccount() {
    try {
      await deleteAccount.mutateAsync();
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Couldn't delete your account. Please try again.");
    }
  }

  if (isLoading && !me) {
    return (
      <div className="mx-auto max-w-[720px] space-y-5">
        <PageHeader title="Settings" />
        <Skeleton className="h-52 w-full rounded-xl" />
        <Skeleton className="h-36 w-full rounded-xl" />
      </div>
    );
  }

  if (isError && !me) {
    return (
      <div className="mx-auto max-w-[720px] space-y-5">
        <PageHeader title="Settings" />
        <Banner
          tone="error"
          action={
            <Button type="button" variant="secondary" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Couldn&apos;t load this. Check your connection and try again.
        </Banner>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[720px] space-y-6">
      <PageHeader title="Settings" subtitle="Manage your profile and account access" />

      {/* Profile section */}
      <Card padding="lg" className="space-y-5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-9 items-center justify-center rounded-md border-2 border-swan bg-polar text-eel">
            <UserRound aria-hidden="true" className="size-5" strokeWidth={2.25} />
          </span>
          <h2 className="text-h2 font-extrabold text-eel">Profile</h2>
        </div>

        <form
          noValidate
          onSubmit={(event) => {
            void handleSubmit(onSaveName)(event);
          }}
          className="space-y-3"
        >
          <Input
            label="Display name"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            error={errors.displayName?.message}
            {...register("displayName")}
          />

          <Button
            type="submit"
            variant="secondary"
            size="md"
            loading={updateMe.isPending}
            leftIcon={<Check aria-hidden="true" className="size-4" strokeWidth={2.5} />}
            className="w-full sm:w-auto"
          >
            Save name
          </Button>
        </form>

        <div className="space-y-1.5">
          <p className="text-small font-bold text-eel">Email address</p>
          <div className="flex min-h-12 items-center gap-2.5 rounded-input border-2 border-swan bg-polar px-3.5 text-body text-eel">
            <Mail aria-hidden="true" className="size-5 shrink-0 text-wolf" strokeWidth={2.25} />
            <span className="truncate">{profile.email}</span>
          </div>
        </div>
      </Card>

      {/* Security & Session section */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-9 items-center justify-center rounded-md border-2 border-swan bg-polar text-eel">
            <Lock aria-hidden="true" className="size-5" strokeWidth={2.25} />
          </span>
          <h2 className="text-h2 font-extrabold text-eel">Security</h2>
        </div>

        <div className="flex flex-col gap-3">
          {profile.provider !== "google" ? (
            <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              loading={sendingReset}
              leftIcon={<KeyRound aria-hidden="true" className="size-5" strokeWidth={2.25} />}
              onClick={() => {
                void handleSendResetEmail();
              }}
            >
              Send password reset email
            </Button>
          ) : null}

          {resetSent ? (
            <Banner tone="info">
              Check your inbox for a password reset link sent to {profile.email}.
            </Banner>
          ) : null}

          <Button
            type="button"
            variant="secondary"
            size="md"
            fullWidth
            loading={signingOut}
            leftIcon={<LogOut aria-hidden="true" className="size-5" strokeWidth={2.25} />}
            onClick={() => {
              void handleSignOut();
            }}
          >
            Sign out
          </Button>
        </div>
      </Card>

      {/* Danger zone */}
      <Card padding="lg" className="space-y-4 border-tomato-face bg-tomato-tint/35">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-9 items-center justify-center rounded-md border-2 border-tomato-face bg-tomato-tint text-tomato-ink">
            <AlertTriangle aria-hidden="true" className="size-5" strokeWidth={2.25} />
          </span>
          <h2 className="text-h2 font-extrabold text-tomato-ink">Danger zone</h2>
        </div>

        <p className="text-body text-eel">
          Permanently remove your account, dishes, plans, photos, and templates.
        </p>

        <Button
          type="button"
          variant="danger"
          size="md"
          fullWidth
          leftIcon={<Trash2 aria-hidden="true" className="size-5" strokeWidth={2.25} />}
          onClick={() => setDeleteDialogOpen(true)}
          className="sm:w-auto"
        >
          Delete account
        </Button>
      </Card>

      <DeleteAccountDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        isDeleting={deleteAccount.isPending}
        onConfirmDelete={handleDeleteAccount}
      />
    </div>
  );
}
