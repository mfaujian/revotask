"use client";

import { useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { isAbortError, isApiError, toUserMessage } from "../lib/errors";
import { showError } from "../lib/toast";

/**
 * Converts any thrown value into a toast (FE-019). The only client-side owner of
 * logout on a 401. Server-side 401s are handled by lib/serverAuth.ts instead.
 */

export const SESSION_EXPIRED_MESSAGE = "Your session expired. Please log in again.";
const SESSION_EXPIRED_TOAST_ID = "session-expired";

export interface ErrorHandlerOptions {
  /**
   * The failed request submitted credentials (login, R02). A 401 then means the
   * credentials were rejected, not that a session expired: the backend message is
   * shown and nobody is logged out (AC-FR-FE-003.2).
   */
  credentialFailure?: boolean;
}

export type ErrorHandler = (error: unknown, options?: ErrorHandlerOptions) => void;

export function useErrorHandler(): ErrorHandler {
  const { logout } = useAuth();

  return useCallback(
    (error: unknown, options?: ErrorHandlerOptions): void => {
      if (isAbortError(error)) {
        return;
      }
      if (isApiError(error) && error.statusCode === 401 && !options?.credentialFailure) {
        // A fixed id keeps simultaneous 401s from stacking toasts.
        showError(SESSION_EXPIRED_MESSAGE, { id: SESSION_EXPIRED_TOAST_ID });
        void logout();
        return;
      }
      // ApiError: backend message (or network message for status 0). Anything else: generic.
      showError(toUserMessage(error));
    },
    [logout],
  );
}
