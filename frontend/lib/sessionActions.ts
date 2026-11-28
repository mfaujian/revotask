"use server";

import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, secondsUntilExpiry } from "./tokenExpiry";

/**
 * Server Actions that own the session cookie (design §9.3, OA-1).
 * The cookie is read only by lib/serverAuth.ts and the route guard, never by Flask.
 */

export async function createSession(token: string): Promise<void> {
  const maxAge = secondsUntilExpiry(token);
  if (maxAge <= 0) {
    // The message never includes the token (FE-011).
    throw new Error("Cannot create a session from an expired or unreadable token.");
  }
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete({ name: SESSION_COOKIE_NAME, path: "/" });
}
