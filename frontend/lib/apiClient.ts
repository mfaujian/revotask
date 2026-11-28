import {
  ApiError,
  ABORTED_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  UNEXPECTED_RESPONSE_MESSAGE,
  isAbortError,
} from "./errors";
import type { ApiEnvelope, ApiErrorBody } from "../types/api";

/**
 * The only code that calls fetch against the API (FE-005).
 * Pure functions: no React, no session state. The caller passes the token per call.
 * This is the only file that reads API_BASE_URL and NEXT_PUBLIC_API_BASE_URL (FE-006).
 */

export interface RequestOptions {
  /** Sent as `Authorization: Bearer <token>` when present. */
  token?: string | null;
  signal?: AbortSignal;
}

type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

function isServer(): boolean {
  return typeof window === "undefined";
}

function getBaseUrl(): string {
  // Static access is required so Next.js can inline the public variable in the browser bundle.
  const value = isServer() ? process.env.API_BASE_URL : process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!value) {
    throw new ApiError("API base URL is not configured.", 0);
  }
  return value.replace(/\/+$/, "");
}

function abortedError(): ApiError {
  return new ApiError(ABORTED_MESSAGE, 0, { aborted: true });
}

function toTransportError(error: unknown, signal?: AbortSignal): ApiError {
  if (isAbortError(error) || signal?.aborted === true) {
    return abortedError();
  }
  return new ApiError(NETWORK_ERROR_MESSAGE, 0);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function request<T>(
  method: HttpMethod,
  path: string,
  body: unknown,
  options: RequestOptions,
): Promise<T> {
  const url = `${getBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const init: RequestInit = { method, headers, signal: options.signal };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
  }
  if (isServer()) {
    init.cache = "no-store";
  }

  let status: number;
  let ok: boolean;
  let text: string;
  try {
    const response = await fetch(url, init);
    status = response.status;
    ok = response.ok;
    text = await response.text();
  } catch (error) {
    throw toTransportError(error, options.signal);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ApiError(UNEXPECTED_RESPONSE_MESSAGE, status);
  }

  if (!ok) {
    const errorBody = isRecord(parsed) ? (parsed as Partial<ApiErrorBody>) : undefined;
    const message =
      typeof errorBody?.error === "string" && errorBody.error !== ""
        ? errorBody.error
        : `Request failed with status ${status}.`;
    throw new ApiError(message, status);
  }

  if (!isRecord(parsed) || !("data" in parsed)) {
    throw new ApiError(UNEXPECTED_RESPONSE_MESSAGE, status);
  }
  return (parsed as unknown as ApiEnvelope<T>).data;
}

export const apiClient = {
  get<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return request<T>("GET", path, undefined, options);
  },
  post<T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    return request<T>("POST", path, body, options);
  },
  patch<T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    return request<T>("PATCH", path, body, options);
  },
  delete<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return request<T>("DELETE", path, undefined, options);
  },
};
