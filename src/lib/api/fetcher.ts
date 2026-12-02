import type { ApiErrorCode, ApiErrorEnvelope, ApiSuccessEnvelope } from "@/types/api";

export class ApiClientError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function isErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.error !== "object" || candidate.error === null) return false;
  const errObj = candidate.error as Record<string, unknown>;
  return typeof errObj.code === "string" && typeof errObj.message === "string";
}

function isSuccessEnvelope<T>(value: unknown): value is ApiSuccessEnvelope<T> {
  return typeof value === "object" && value !== null && "data" in value;
}

async function executeFetch<T>(
  path: string,
  init: RequestInit & { bodyJson?: unknown } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  let body: BodyInit | null | undefined = init.body;

  if (init.bodyJson !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(init.bodyJson);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers,
      body,
      credentials: "same-origin",
    });
  } catch {
    throw new ApiClientError(
      "INTERNAL",
      "Couldn't load this. Check your connection and try again.",
      0,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    if (!response.ok) {
      throw new ApiClientError(
        "INTERNAL",
        "Something went wrong. Please try again.",
        response.status,
      );
    }
    throw new ApiClientError("INTERNAL", "Unexpected response format.", response.status);
  }

  if (!response.ok) {
    if (isErrorEnvelope(payload)) {
      throw new ApiClientError(
        payload.error.code,
        payload.error.message,
        response.status,
        payload.error.details,
      );
    }
    throw new ApiClientError(
      "INTERNAL",
      "Something went wrong. Please try again.",
      response.status,
    );
  }

  if (!isSuccessEnvelope<T>(payload)) {
    throw new ApiClientError("INTERNAL", "Unexpected response envelope.", response.status);
  }

  return payload.data;
}

export function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  return executeFetch<T>(path, { ...init, method: "GET" });
}

export function apiPost<T>(path: string, bodyJson?: unknown, init?: RequestInit): Promise<T> {
  return executeFetch<T>(path, { ...init, method: "POST", bodyJson });
}

export function apiPut<T>(path: string, bodyJson?: unknown, init?: RequestInit): Promise<T> {
  return executeFetch<T>(path, { ...init, method: "PUT", bodyJson });
}

export function apiPutFormData<T>(
  path: string,
  formData: FormData,
  init?: RequestInit,
): Promise<T> {
  return executeFetch<T>(path, { ...init, method: "PUT", body: formData });
}

export function apiPatch<T>(path: string, bodyJson?: unknown, init?: RequestInit): Promise<T> {
  return executeFetch<T>(path, { ...init, method: "PATCH", bodyJson });
}

export function apiDelete<T = void>(
  path: string,
  bodyJson?: unknown,
  init?: RequestInit,
): Promise<T> {
  return executeFetch<T>(path, { ...init, method: "DELETE", bodyJson });
}
