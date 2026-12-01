"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toaster";
import { getPublicEnv } from "@/lib/env";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { sanitizeNextPath } from "@/lib/validation/auth";

export function GoogleAuthButton({ nextPath = "/" }: { nextPath?: string }) {
  const [loading, setLoading] = useState(false);

  async function handleGoogleLogin() {
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const baseOrigin =
        typeof window !== "undefined"
          ? window.location.origin
          : getPublicEnv().NEXT_PUBLIC_SITE_URL;
      const safeNext = sanitizeNextPath(nextPath);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${baseOrigin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        },
      });
      if (error) {
        toast.error("Couldn't start Google sign-in. Try again.");
        setLoading(false);
      }
    } catch {
      toast.error("Couldn't start Google sign-in. Try again.");
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="lg"
      fullWidth
      loading={loading}
      onClick={() => {
        void handleGoogleLogin();
      }}
      leftIcon={
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/brand/google-g.svg"
          alt=""
          aria-hidden="true"
          width={20}
          height={20}
          className="size-5 shrink-0"
        />
      }
    >
      Continue with Google
    </Button>
  );
}
