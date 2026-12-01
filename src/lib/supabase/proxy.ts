import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import { sanitizeNextPath } from "@/lib/validation/auth";
import type { Database } from "@/types/database";

const GUEST_ONLY_AUTH_ROUTES = new Set(["/login", "/signup", "/forgot-password"]);

const PROTECTED_APP_PREFIXES = [
  "/dishes",
  "/plans",
  "/groceries",
  "/templates",
  "/tags",
  "/settings",
] as const;

export type ProxyAction = { type: "next" } | { type: "redirect"; location: string };

function isProtectedAppPath(pathname: string): boolean {
  return PROTECTED_APP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Pure route-access matrix decision matching docs/05 §3.2 so proxy rules
 * can be verified directly in automated tests.
 */
export function resolveProxyAction(
  pathname: string,
  search: string,
  isAuthenticated: boolean,
): ProxyAction {
  if (pathname.startsWith("/api/") || pathname === "/auth/callback") {
    return { type: "next" };
  }

  if (pathname === "/reset-password") {
    if (!isAuthenticated) {
      return { type: "redirect", location: "/forgot-password" };
    }
    return { type: "next" };
  }

  if (GUEST_ONLY_AUTH_ROUTES.has(pathname)) {
    if (isAuthenticated) {
      return { type: "redirect", location: "/" };
    }
    return { type: "next" };
  }

  if (pathname === "/") {
    if (!isAuthenticated) {
      return { type: "redirect", location: "/login" };
    }
    return { type: "next" };
  }

  if (isProtectedAppPath(pathname) && !isAuthenticated) {
    const safeNext = sanitizeNextPath(`${pathname}${search}`);
    const loginUrl = safeNext === "/" ? "/login" : `/login?next=${encodeURIComponent(safeNext)}`;
    return { type: "redirect", location: loginUrl };
  }

  return { type: "next" };
}

function copyCookies(source: NextResponse, target: NextResponse): NextResponse {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }
  return target;
}

/**
 * Refreshes @supabase/ssr session cookies using `getUser()` and enforces route access (docs/05 §3).
 */
export async function updateSessionAndGuard(request: NextRequest): Promise<NextResponse> {
  const env = getPublicEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // Never trust getSession() on the server; always validate against Supabase Auth (05 §3.1).
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  const isAuthenticated = Boolean(user && !error);
  const { pathname, search } = request.nextUrl;
  const decision = resolveProxyAction(pathname, search, isAuthenticated);

  if (decision.type === "redirect") {
    const targetUrl = new URL(decision.location, request.url);
    const redirectResponse = NextResponse.redirect(targetUrl, { status: 307 });
    return copyCookies(response, redirectResponse);
  }

  return response;
}
