/**
 * @jest-environment node
 *
 * T-WEB-03: tokenExpiry decodes `exp` without verifying (design §4.2, §9.3, OA-1).
 */
import { getTokenExpiry, isTokenExpired, secondsUntilExpiry } from "@/lib/tokenExpiry";

function b64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function makeToken(payload: object): string {
  // The signature segment is garbage on purpose: the decoder must not verify it.
  return `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url(payload)}.not-a-real-signature`;
}

describe("tokenExpiry", () => {
  it("reads exp without verifying the signature", () => {
    expect(getTokenExpiry(makeToken({ sub: "u1", exp: 2000000000 }))).toBe(2000000000);
  });

  it("returns null for missing, malformed or exp-less tokens", () => {
    expect(getTokenExpiry(undefined)).toBeNull();
    expect(getTokenExpiry("")).toBeNull();
    expect(getTokenExpiry("abc")).toBeNull();
    expect(getTokenExpiry("a.%%%.c")).toBeNull();
    expect(getTokenExpiry(makeToken({ sub: "u1" }))).toBeNull();
    expect(getTokenExpiry(makeToken({ exp: "soon" }))).toBeNull();
  });

  it("isTokenExpired compares exp with the supplied time", () => {
    const token = makeToken({ exp: 1000 });
    expect(isTokenExpired(token, 999 * 1000)).toBe(false);
    expect(isTokenExpired(token, 1000 * 1000)).toBe(true);
    expect(isTokenExpired(token, 1001 * 1000)).toBe(true);
  });

  it("treats an unreadable token as expired", () => {
    expect(isTokenExpired("garbage")).toBe(true);
  });

  it("secondsUntilExpiry returns whole seconds and never goes negative", () => {
    const token = makeToken({ exp: 1000 });
    expect(secondsUntilExpiry(token, 400 * 1000)).toBe(600);
    expect(secondsUntilExpiry(token, 5000 * 1000)).toBe(0);
    expect(secondsUntilExpiry("garbage")).toBe(0);
  });
});
