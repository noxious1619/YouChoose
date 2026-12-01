import { NextResponse } from "next/server";
import { AppError } from "@/lib/api/errors";
import {
  API_ERROR_STATUS,
  type ApiErrorCode,
  type ApiErrorEnvelope,
  type ApiSuccessEnvelope,
} from "@/types/api";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
} as const;

/**
 * Returns a standard `{ data }` JSON response with `Cache-Control: no-store`.
 */
export function ok<T>(data: T, status: 200 | 201 = 200): NextResponse<ApiSuccessEnvelope<T>> {
  return NextResponse.json<ApiSuccessEnvelope<T>>({ data }, { status, headers: NO_STORE_HEADERS });
}

/**
 * Returns an empty `204 No Content` response.
 */
export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204, headers: NO_STORE_HEADERS });
}

/**
 * Returns a standard `{ error: { code, message, details? } }` JSON error response.
 */
export function fail(
  code: ApiErrorCode,
  message: string,
  details?: unknown,
): NextResponse<ApiErrorEnvelope> {
  return NextResponse.json<ApiErrorEnvelope>(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status: API_ERROR_STATUS[code], headers: NO_STORE_HEADERS },
  );
}

/**
 * Maps known `AppError` instances directly and logs unexpected failures without PII (docs/05 §7.1).
 */
export function handleRouteError(
  err: unknown,
  routeLabel: string,
  userId?: string,
): NextResponse<ApiErrorEnvelope> {
  if (err instanceof AppError) {
    return fail(err.code, err.message, err.details);
  }

  console.error(
    JSON.stringify({
      level: "error",
      code: "INTERNAL",
      route: routeLabel,
      userIdPrefix: userId ? userId.slice(0, 8) : null,
      message: "unexpected_route_error",
    }),
  );

  return fail("INTERNAL", "Something went wrong. Please try again.");
}
