import { z } from "zod";

import { LIMITS } from "@/lib/constants";
import { isValidCalendarDate } from "@/lib/domain/dates";
import { collapseWhitespace, normalize } from "@/lib/domain/normalize";

// Single-line text fields disallow ASCII control characters (\u0000..\u001F, \u007F).
export const CONTROL_CHARS_REGEX = /[\u0000-\u001f\u007f]/;
export const NULL_BYTE_REGEX = /\u0000/;

export const uuidSchema = z.uuid("Invalid identifier");

export const trimmedStringSchema = z.string().trim();

/**
 * Shared validator for single-line trimmed/space-collapsed names (dish, ingredient, tag, template, plan).
 * Rejects internal control characters after outer trimming so pasted single-line text cleans up
 * while multi-line or binary control bytes fail validation before DB checks.
 */
export function singleLineNameSchema(minLength: number, maxLength: number, label: string) {
  return trimmedStringSchema
    .refine((v) => !CONTROL_CHARS_REGEX.test(v), {
      message: `${label} contains invalid characters`,
    })
    .transform((v) => collapseWhitespace(v))
    .pipe(
      z
        .string()
        .min(minLength, `Enter a ${label.toLowerCase()}`)
        .max(maxLength, `${label} must be at most ${maxLength} characters`),
    )
    .refine((v) => normalize(v).length >= 1, {
      message: `Enter a ${label.toLowerCase()}`,
    });
}

export const calendarDateSchema = trimmedStringSchema
  .refine((val) => isValidCalendarDate(val), {
    message: "Enter a valid YYYY-MM-DD date",
  })
  .refine((val) => val >= "2000-01-01" && val <= "2100-12-31", {
    message: "Date must be between 2000-01-01 and 2100-12-31",
  });

export const peopleCountSchema = z
  .number({ error: "Enter a number of people" })
  .int("People count must be a whole number")
  .min(LIMITS.PEOPLE_MIN, `People count must be at least ${LIMITS.PEOPLE_MIN}`)
  .max(LIMITS.PEOPLE_MAX, `People count must be at most ${LIMITS.PEOPLE_MAX}`);

/**
 * Converts blank/whitespace-only strings or null/undefined to `null`, otherwise keeps trimmed string
 * bounded by `maxLength` and rejects NUL bytes.
 */
export function optionalNullableTextSchema(maxLength: number, label: string) {
  return z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined) return null;
      const trimmed = val.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine((val) => val === null || !NULL_BYTE_REGEX.test(val), {
      message: `${label} contains invalid characters`,
    })
    .refine((val) => val === null || val.length <= maxLength, {
      message: `${label} must be at most ${maxLength} characters`,
    });
}
