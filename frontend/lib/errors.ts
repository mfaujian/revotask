/**
 * Typed errors for the API layer (FE-036, AC-FR-FE-018.3 to .5).
 * `statusCode` is the HTTP status. It is 0 when no HTTP response exists
 * (network failure, aborted request, missing configuration).
 * `message` is the backend `error` string when the backend supplied one.
 */

export const NETWORK_ERROR_MESSAGE = "Network error. Check your connection and try again.";
export const UNEXPECTED_RESPONSE_MESSAGE = "Unexpected response from the server.";
export const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";
export const ABORTED_MESSAGE = "Request cancelled.";

export class ApiError extends Error {
  readonly statusCode: number;
  /** True only for an error created because the caller aborted the request. Handlers ignore it. */
  readonly aborted: boolean;

  constructor(message: string, statusCode: number, options: { aborted?: boolean } = {}) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.aborted = options.aborted === true;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** True for the abort-marked ApiError and for a native AbortError thrown by fetch. */
export function isAbortError(value: unknown): boolean {
  if (value instanceof ApiError) {
    return value.aborted;
  }
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { name?: unknown }).name === "AbortError"
  );
}

/** Converts any thrown value into a message that is safe to show to a user. */
export function toUserMessage(error: unknown): string {
  if (isAbortError(error)) {
    return ABORTED_MESSAGE;
  }
  if (isApiError(error)) {
    if (error.statusCode === 0) {
      return NETWORK_ERROR_MESSAGE;
    }
    return error.message.trim() !== "" ? error.message : GENERIC_ERROR_MESSAGE;
  }
  return GENERIC_ERROR_MESSAGE;
}
