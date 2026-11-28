/**
 * @jest-environment node
 *
 * T-WEB-03: server-side auth (design §4.2, FE-009, AC-FR-FE-007.2, AC-FR-FE-020.6).
 */
import { ApiError } from "@/lib/errors";
import { getCurrentUser, getServerToken, handleServerError } from "@/lib/serverAuth";
import { apiClient } from "@/lib/apiClient";

jest.mock("server-only", () => ({}));
jest.mock("react", () => ({
  ...jest.requireActual("react"),
  // Pass-through: per-request caching is a React server feature.
  cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

const cookieGet = jest.fn();
jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => ({ get: cookieGet })),
}));

const redirectMock = jest.fn((url: string): never => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
jest.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
}));

jest.mock("@/lib/apiClient", () => ({
  apiClient: { get: jest.fn() },
}));

const user = { id: "u1", email: "a@example.com", name: "Ana", created_at: "2025-01-01T00:00:00+00:00" };

function makeToken(exp: number): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "HS256" })}.${part({ sub: "u1", exp })}.sig`;
}
const future = () => makeToken(Math.floor(Date.now() / 1000) + 3600);

describe("serverAuth", () => {
  beforeEach(() => jest.clearAllMocks());

  describe("getServerToken", () => {
    it("returns the cookie token", async () => {
      const token = future();
      cookieGet.mockReturnValue({ value: token });
      await expect(getServerToken()).resolves.toBe(token);
      expect(cookieGet).toHaveBeenCalledWith("revotask_token");
    });

    it("returns null when the cookie is missing or expired", async () => {
      cookieGet.mockReturnValue(undefined);
      await expect(getServerToken()).resolves.toBeNull();
      cookieGet.mockReturnValue({ value: makeToken(1) });
      await expect(getServerToken()).resolves.toBeNull();
    });
  });

  describe("getCurrentUser", () => {
    it("returns null for a visitor without calling the API", async () => {
      cookieGet.mockReturnValue(undefined);
      await expect(getCurrentUser()).resolves.toBeNull();
      expect(apiClient.get).not.toHaveBeenCalled();
    });

    it("returns { token, user } from GET /users/me with the cookie token", async () => {
      const token = future();
      cookieGet.mockReturnValue({ value: token });
      (apiClient.get as jest.Mock).mockResolvedValue(user);
      await expect(getCurrentUser()).resolves.toEqual({ token, user });
      expect(apiClient.get).toHaveBeenCalledWith("/users/me", { token });
    });

    it("returns null on a 401", async () => {
      cookieGet.mockReturnValue({ value: future() });
      (apiClient.get as jest.Mock).mockRejectedValue(new ApiError("Token has expired", 401));
      await expect(getCurrentUser()).resolves.toBeNull();
    });

    it("rethrows other failures", async () => {
      cookieGet.mockReturnValue({ value: future() });
      const failure = new ApiError("Internal server error", 500);
      (apiClient.get as jest.Mock).mockRejectedValue(failure);
      await expect(getCurrentUser()).rejects.toBe(failure);
    });
  });

  describe("handleServerError", () => {
    it("redirects a 401 to /login?reason=expired", () => {
      expect(() => handleServerError(new ApiError("Token has expired", 401))).toThrow(
        "NEXT_REDIRECT:/login?reason=expired",
      );
      expect(redirectMock).toHaveBeenCalledWith("/login?reason=expired");
    });

    it.each([400, 403, 404, 409, 500, 0])("rethrows a %s without redirecting", (status) => {
      const error = new ApiError("nope", status);
      expect(() => handleServerError(error)).toThrow(error);
      expect(redirectMock).not.toHaveBeenCalled();
    });

    it("rethrows a non-ApiError without redirecting", () => {
      const error = new Error("boom");
      expect(() => handleServerError(error)).toThrow(error);
      expect(redirectMock).not.toHaveBeenCalled();
    });
  });
});
