import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import { AppError, validationAppError } from "@/lib/api/errors";
import { assertSameOrigin } from "@/lib/api/origin";
import { fail, handleRouteError } from "@/lib/api/response";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";
import type { Database } from "@/types/database";

export interface AuthenticatedContext {
  request: NextRequest;
  user: User;
  supabase: SupabaseClient<Database>;
}

export interface RouteOptions {
  route: string;
}

/**
 * Parses and validates JSON request bodies using a shared Zod schema.
 */
export async function parseJsonBody<TSchema extends z.ZodType>(
  request: Request,
  schema: TSchema,
): Promise<z.output<TSchema>> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    throw new AppError("INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    throw validationAppError(parsed.error);
  }

  return parsed.data;
}

/**
 * Parses URL search parameters using a shared Zod schema.
 */
export function parseQueryParams<TSchema extends z.ZodType>(
  url: URL,
  schema: TSchema,
): z.output<TSchema> {
  const queryObj: Record<string, string | string[]> = {};
  for (const key of new Set(url.searchParams.keys())) {
    const values = url.searchParams.getAll(key);
    queryObj[key] = values.length > 1 ? values : (values[0] ?? "");
  }

  const parsed = schema.safeParse(queryObj);
  if (!parsed.success) {
    throw validationAppError(parsed.error);
  }

  return parsed.data;
}

/**
 * Validates route UUID path parameters; malformed UUIDs return 404 per docs/03 §6.
 */
export function parseUuidParam(rawId: string): string {
  const parsed = uuidSchema.safeParse(rawId);
  if (!parsed.success) {
    throw new AppError("NOT_FOUND", "Resource not found.");
  }
  return parsed.data;
}

/**
 * Wraps an API v1 handler with Origin CSRF enforcement (mutations), `supabase.auth.getUser()`
 * session verification, and uniform error handling (docs/03 §1.7, AGENTS.md §6 rule 5).
 */
export function withAuth<TParams = Record<string, never>>(
  options: RouteOptions,
  handler: (ctx: AuthenticatedContext, params: TParams) => Promise<NextResponse>,
) {
  return async function wrappedHandler(
    request: NextRequest,
    routeContext?: { params: Promise<TParams> },
  ): Promise<NextResponse> {
    let userId: string | undefined;

    try {
      assertSameOrigin(request);

      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return fail("UNAUTHENTICATED", "Log in to continue.");
      }

      userId = user.id;
      const params = routeContext ? await routeContext.params : ({} as TParams);
      return await handler({ request, user, supabase }, params);
    } catch (err) {
      return handleRouteError(err, options.route, userId);
    }
  };
}
