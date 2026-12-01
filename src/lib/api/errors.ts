import type { ZodError } from "zod";
import { API_ERROR_STATUS, type ApiErrorCode, type ValidationErrorDetail } from "@/types/api";

/**
 * Typed domain/service error mapped 1:1 to docs/03 §1.4 HTTP error responses.
 */
export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = API_ERROR_STATUS[code];
    this.details = details;
  }
}

export function validationErrorDetails(error: ZodError): ValidationErrorDetail[] {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

export function validationAppError(error: ZodError): AppError {
  return new AppError(
    "VALIDATION_ERROR",
    "Check your inputs and try again.",
    validationErrorDetails(error),
  );
}
