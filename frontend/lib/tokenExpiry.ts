/**
 * Reads the `exp` claim of a JWT without verifying the signature (design §4.2, §8.7).
 * Used by the route guard (proxy.ts) and by createSession. Flask stays the authority.
 * Relies on atob and TextDecoder, available in Node.js, the proxy runtime and browsers.
 * jsdom does not provide TextDecoder, so its tests run in the node Jest environment.
 */

export const SESSION_COOKIE_NAME = "revotask_token";

function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Returns `exp` in seconds since the epoch, or null when the token has no readable `exp`. */
export function getTokenExpiry(token: string | null | undefined): number | null {
  if (!token) {
    return null;
  }
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }
  try {
    const payload: unknown = JSON.parse(decodeBase64Url(parts[1]));
    if (typeof payload !== "object" || payload === null) {
      return null;
    }
    const exp = (payload as { exp?: unknown }).exp;
    return typeof exp === "number" && Number.isFinite(exp) ? exp : null;
  } catch {
    return null;
  }
}

/** True when `exp` is missing, unreadable or not after `nowMs`. */
export function isTokenExpired(token: string | null | undefined, nowMs: number = Date.now()): boolean {
  const exp = getTokenExpiry(token);
  return exp === null || exp * 1000 <= nowMs;
}

/** Whole seconds until `exp`, never negative. Returns 0 when `exp` is missing or past. */
export function secondsUntilExpiry(token: string | null | undefined, nowMs: number = Date.now()): number {
  const exp = getTokenExpiry(token);
  if (exp === null) {
    return 0;
  }
  return Math.max(0, Math.floor(exp - nowMs / 1000));
}
