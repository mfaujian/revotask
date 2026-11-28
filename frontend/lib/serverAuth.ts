import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiClient } from "./apiClient";
import { isApiError } from "./errors";
import { SESSION_COOKIE_NAME, isTokenExpired } from "./tokenExpiry";
import type { User } from "../types/api";

/**
 * Server-side authentication (OA-1, FE-009). Reads the HttpOnly session cookie.
 * Server Components never use AuthContext, useAuth or browser storage.
 */

export interface ServerSession {
  token: string;
  user: User;
}

/** The session token, or null when the cookie is missing or its `exp` has passed. */
export async function getServerToken(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token || isTokenExpired(token)) {
    return null;
  }
  return token;
}

/**
 * Loads the current user with GET /users/me (R24). Returns null for a visitor or
 * when Flask answers 401. Other failures are rethrown. Cached per request.
 */
export const getCurrentUser = cache(async (): Promise<ServerSession | null> => {
  const token = await getServerToken();
  if (!token) {
    return null;
  }
  try {
    const user = await apiClient.get<User>("/users/me", { token });
    return { token, user };
  } catch (error) {
    if (isApiError(error) && error.statusCode === 401) {
      return null;
    }
    throw error;
  }
});

/** Redirects a 401 to /login?reason=expired. Any other error is rethrown unchanged. */
export function handleServerError(error: unknown): never {
  if (isApiError(error) && error.statusCode === 401) {
    redirect("/login?reason=expired");
  }
  throw error;
}
