import { AppError } from "@/lib/api/errors";
import { getPublicEnv } from "@/lib/env";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export interface OriginCheckOptions {
  /** Force checking missing Origin headers even when NODE_ENV === "test". */
  force?: boolean;
}

/**
 * Same-origin CSRF guard for cookie-authenticated mutations (docs/03 §1.5, docs/05 §6.1).
 */
export function assertSameOrigin(request: Request, options: OriginCheckOptions = {}): void {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    return;
  }

  const originHeader = request.headers.get("origin");
  const isTestEnv = process.env.NODE_ENV === "test";

  if (!originHeader) {
    if (isTestEnv && !options.force) {
      return;
    }
    throw new AppError("BAD_ORIGIN", "Missing request origin.");
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    throw new AppError("BAD_ORIGIN", "Invalid request origin.");
  }

  if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
    throw new AppError("BAD_ORIGIN", "Invalid request origin protocol.");
  }

  const siteUrl = new URL(getPublicEnv().NEXT_PUBLIC_SITE_URL);
  if (parsedOrigin.host === siteUrl.host) {
    return;
  }

  // In local dev / non-production environments, also allow matching the request Host header
  // (e.g. 127.0.0.1:3000 vs localhost:3000) per docs/03 §1.5.
  if (process.env.NODE_ENV !== "production") {
    const requestHost = request.headers.get("host");
    if (requestHost && parsedOrigin.host === requestHost) {
      return;
    }
  }

  throw new AppError("BAD_ORIGIN", "Cross-origin requests are not allowed.");
}
