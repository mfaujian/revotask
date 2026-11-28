import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, isTokenExpired, getTokenExpiry } from "./lib/tokenExpiry";

/**
 * Route guard (OA-1, FE-012). `proxy.ts` is the Next.js 16 name (C-1: Next.js 16.4.6).
 * A usability measure only: it decodes `exp` and never verifies the signature.
 * Flask remains the authority.
 */

export type GuardDecision =
  | { action: "allow" }
  | { action: "redirect"; reason: "missing" | "expired" | "invalid"; clearCookie: boolean };

/** Pure redirect decision. `nowMs` is injectable for tests. */
export function decideGuard(token: string | undefined, nowMs: number = Date.now()): GuardDecision {
  if (!token) {
    return { action: "redirect", reason: "missing", clearCookie: false };
  }
  if (getTokenExpiry(token) === null) {
    return { action: "redirect", reason: "invalid", clearCookie: true };
  }
  if (isTokenExpired(token, nowMs)) {
    return { action: "redirect", reason: "expired", clearCookie: true };
  }
  return { action: "allow" };
}

export function proxy(request: NextRequest): NextResponse {
  const decision = decideGuard(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (decision.action === "allow") {
    return NextResponse.next();
  }
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const response = NextResponse.redirect(url);
  if (decision.clearCookie) {
    response.cookies.delete(SESSION_COOKIE_NAME);
  }
  return response;
}

export const config = {
  matcher: ["/", "/boards/:path*", "/my-tasks", "/profile"],
};
