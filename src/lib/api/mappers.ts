import type { User } from "@supabase/supabase-js";
import type { AuthProvider, MeDTO } from "@/types/api";

function resolveAuthProvider(user: User): AuthProvider {
  const appMeta = user.app_metadata;
  const providers = Array.isArray(appMeta?.providers) ? appMeta.providers : [];
  const hasEmail =
    appMeta?.provider === "email" ||
    providers.includes("email") ||
    (user.identities ?? []).some((identity) => identity.provider === "email");

  if (!hasEmail && (appMeta?.provider === "google" || providers.includes("google"))) {
    return "google";
  }

  return "email";
}

/**
 * Projects an authenticated Supabase user + `profiles` row into `MeDTO` (never leaks raw DB rows).
 */
export function mapProfileToMeDTO(
  user: User,
  profile: { display_name: string | null } | null,
): MeDTO {
  return {
    id: user.id,
    email: user.email ?? "",
    displayName: profile?.display_name ?? null,
    provider: resolveAuthProvider(user),
  };
}
