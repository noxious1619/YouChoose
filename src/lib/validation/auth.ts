import { z } from "zod";

import { LIMITS } from "@/lib/constants";
import { CONTROL_CHARS_REGEX, optionalNullableTextSchema } from "@/lib/validation/common";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

export const newPasswordSchema = z
  .string()
  .min(LIMITS.PASSWORD_MIN, `Password must be at least ${LIMITS.PASSWORD_MIN} characters`);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});

export const signupSchema = z.object({
  displayName: optionalNullableTextSchema(LIMITS.DISPLAY_NAME_MAX, "Display name").refine(
    (val) => val === null || !CONTROL_CHARS_REGEX.test(val),
    { message: "Display name contains invalid characters" },
  ),
  email: emailSchema,
  password: newPasswordSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((val) => val.password === val.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

/**
 * Validates `?next=` redirect targets against open redirects (docs/05 §3.3).
 * Only relative paths starting with a single `/` (and not `//`, `/\`, schemes, or control chars) are kept.
 */
export function sanitizeNextPath(next: string | null | undefined): string {
  if (typeof next !== "string") return "/";
  const s = next.trim();
  if (s.length === 0) return "/";
  if (CONTROL_CHARS_REGEX.test(s)) return "/";
  if (!s.startsWith("/") || s.startsWith("//") || s.startsWith("/\\") || s.includes("\\")) {
    return "/";
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s) || /(?:javascript|vbscript|data):/i.test(s)) {
    return "/";
  }
  try {
    const parsed = new URL(s, "https://youchoose.local");
    if (parsed.origin !== "https://youchoose.local") return "/";
  } catch {
    return "/";
  }
  return s;
}
