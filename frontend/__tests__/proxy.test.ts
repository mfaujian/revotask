/**
 * @jest-environment node
 *
 * T-WEB-03: route guard (design §4.2 "Route protection", FE-012, AC-FR-FE-001.2, .3).
 */
import { NextRequest } from "next/server";
import { config, decideGuard, proxy } from "@/proxy";

const NOW = Date.UTC(2030, 0, 1);

function makeToken(exp: number): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "HS256" })}.${part({ sub: "u1", exp })}.unverified`;
}

describe("decideGuard (pure)", () => {
  it("redirects when the cookie is missing, without clearing", () => {
    expect(decideGuard(undefined, NOW)).toEqual({ action: "redirect", reason: "missing", clearCookie: false });
    expect(decideGuard("", NOW)).toEqual({ action: "redirect", reason: "missing", clearCookie: false });
  });

  it("redirects and clears the cookie when exp has passed", () => {
    const token = makeToken(NOW / 1000 - 1);
    expect(decideGuard(token, NOW)).toEqual({ action: "redirect", reason: "expired", clearCookie: true });
  });

  it("redirects and clears an unreadable token", () => {
    expect(decideGuard("garbage", NOW)).toEqual({ action: "redirect", reason: "invalid", clearCookie: true });
  });

  it("allows a token whose exp is in the future, without verifying the signature", () => {
    expect(decideGuard(makeToken(NOW / 1000 + 60), NOW)).toEqual({ action: "allow" });
  });
});

describe("proxy", () => {
  function requestWith(path: string, cookie?: string): NextRequest {
    return new NextRequest(`http://localhost:3000${path}`, {
      headers: cookie ? { cookie: `revotask_token=${cookie}` } : {},
    });
  }

  it("redirects a visitor on /profile to /login", () => {
    const response = proxy(requestWith("/profile"));
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location") as string).pathname).toBe("/login");
  });

  it("deletes an expired cookie while redirecting", () => {
    const response = proxy(requestWith("/boards/abc?x=1", makeToken(1)));
    expect(new URL(response.headers.get("location") as string).pathname).toBe("/login");
    expect(new URL(response.headers.get("location") as string).search).toBe("");
    expect(response.headers.get("set-cookie")).toMatch(/revotask_token=;/);
  });

  it("lets a request with an unexpired cookie through", () => {
    const token = makeToken(Math.floor(Date.now() / 1000) + 3600);
    const response = proxy(requestWith("/my-tasks", token));
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("matches exactly the four protected route patterns", () => {
    expect(config.matcher).toEqual(["/", "/boards/:path*", "/my-tasks", "/profile"]);
  });
});
