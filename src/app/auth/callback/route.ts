import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizeNextPath } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

function resolveRedirectOrigin(request: NextRequest): string {
  const siteUrl = getPublicEnv().NEXT_PUBLIC_SITE_URL;
  if (process.env.NODE_ENV === "production") {
    return siteUrl;
  }

  const reqOrigin = request.nextUrl.origin;
  try {
    const reqParsed = new URL(reqOrigin);
    if (reqParsed.hostname === "localhost" || reqParsed.hostname === "127.0.0.1") {
      return reqOrigin;
    }
    const vercelUrl = process.env.VERCEL_URL;
    if (vercelUrl && reqParsed.host === vercelUrl) {
      return reqOrigin;
    }
  } catch {
    return siteUrl;
  }

  return siteUrl;
}

/**
 * Exchanges PKCE authorization/confirmation/recovery code for session cookies
 * and safely redirects via `sanitizeNextPath` (docs/05 §3.4).
 */
export async function GET(request: NextRequest) {
  const origin = resolveRedirectOrigin(request);
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const authError = searchParams.get("error");
  const safeNext = sanitizeNextPath(searchParams.get("next"));

  if (authError || !code) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback`, { status: 307 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(`${origin}/login?error=auth_callback`, { status: 307 });
    }
    return NextResponse.redirect(`${origin}${safeNext}`, { status: 307 });
  } catch {
    return NextResponse.redirect(`${origin}/login?error=auth_callback`, { status: 307 });
  }
}
