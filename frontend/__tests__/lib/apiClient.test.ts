/**
 * apiClient in the browser runtime (jsdom: `window` exists).
 * Server-runtime behaviour is in apiClient.server.test.ts.
 * Covers AC-FR-FE-018.3 to .6, AC-FR-FE-019.2, AC-FR-FE-019.3, AC-EXT-001.3.
 */
import fs from "fs";
import path from "path";
import { apiClient } from "@/lib/apiClient";
import { ApiError, isAbortError, isApiError } from "@/lib/errors";

const BROWSER_URL = "http://browser.test/api";
const SERVER_URL = "http://server.test/api";

type FetchMock = jest.Mock<Promise<Response>, [string, RequestInit]>;

function reply(status: number, body: string): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
  } as unknown as Response;
}

/** Awaits a promise that must reject with an ApiError. Fails explicitly otherwise. */
async function rejectionOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (caught: unknown) {
    if (isApiError(caught)) {
      return caught;
    }
    throw new Error(`Expected an ApiError but caught: ${String(caught)}`);
  }
  throw new Error("Expected the promise to reject, but it resolved");
}

let fetchMock: FetchMock;
const savedEnv = {
  api: process.env.API_BASE_URL,
  pub: process.env.NEXT_PUBLIC_API_BASE_URL,
};

beforeEach(() => {
  process.env.API_BASE_URL = SERVER_URL;
  process.env.NEXT_PUBLIC_API_BASE_URL = BROWSER_URL;
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  if (savedEnv.api === undefined) delete process.env.API_BASE_URL;
  else process.env.API_BASE_URL = savedEnv.api;
  if (savedEnv.pub === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL;
  else process.env.NEXT_PUBLIC_API_BASE_URL = savedEnv.pub;
});

describe("apiClient responses", () => {
  it("AC-FR-FE-018.3: returns the data of a success body", async () => {
    fetchMock.mockResolvedValue(reply(200, JSON.stringify({ data: [{ id: "b1" }] })));
    await expect(apiClient.get("/boards")).resolves.toEqual([{ id: "b1" }]);
  });

  it("AC-FR-FE-018.3: throws ApiError with statusCode and the backend message for an error body", async () => {
    fetchMock.mockResolvedValue(reply(409, JSON.stringify({ error: "Email already registered" })));
    const error = await rejectionOf(apiClient.post("/auth/register", { email: "a@b.c" }));
    expect(isApiError(error)).toBe(true);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(409);
    expect(error.message).toBe("Email already registered");
  });

  it("AC-FR-FE-018.3: an error status without an error string still throws ApiError with the status", async () => {
    fetchMock.mockResolvedValue(reply(500, JSON.stringify({ other: 1 })));
    const error = await rejectionOf(apiClient.get("/boards"));
    expect(isApiError(error)).toBe(true);
    expect(error.statusCode).toBe(500);
  });

  it("AC-FR-FE-018.4: a network failure throws ApiError and is not an abort", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const error = await rejectionOf(apiClient.get("/boards"));
    expect(isApiError(error)).toBe(true);
    expect(error.statusCode).toBe(0);
    expect(isAbortError(error)).toBe(false);
  });

  it("AC-FR-FE-018.4: a non-JSON body throws ApiError carrying the HTTP status", async () => {
    fetchMock.mockResolvedValue(reply(502, "<html>Bad gateway</html>"));
    const error = await rejectionOf(apiClient.get("/boards"));
    expect(isApiError(error)).toBe(true);
    expect(error.statusCode).toBe(502);
  });

  it("AC-FR-FE-018.4: a 200 body without data throws ApiError", async () => {
    fetchMock.mockResolvedValue(reply(200, JSON.stringify({ unexpected: true })));
    await expect(apiClient.get("/boards")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("apiClient abort", () => {
  it("AC-FR-FE-018.5: passes the signal to fetch and throws an abort-marked error that handlers ignore", async () => {
    const abortName = Object.assign(new Error("The operation was aborted."), { name: "AbortError" });
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(abortName));
        }),
    );
    const controller = new AbortController();
    const pending = apiClient.get("/cards?assignee=me", { signal: controller.signal });
    controller.abort();
    const error = await pending.catch((e) => e);

    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
    expect(isAbortError(error)).toBe(true);
    expect(isApiError(error) && error.aborted).toBe(true);
  });

  it("AC-FR-FE-018.5: a network error is not marked as abort when the signal was not aborted", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const controller = new AbortController();
    const error = await apiClient.get("/boards", { signal: controller.signal }).catch((e) => e);
    expect(isAbortError(error)).toBe(false);
  });
});

describe("apiClient request shape", () => {
  it("AC-FR-FE-019.2: uses NEXT_PUBLIC_API_BASE_URL in the browser and no cache override", async () => {
    fetchMock.mockResolvedValue(reply(200, JSON.stringify({ data: [] })));
    await apiClient.get("/boards");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BROWSER_URL}/boards`);
    expect(init.cache).toBeUndefined();
  });

  it("sends the per-call token as a Bearer header and no header without a token", async () => {
    fetchMock.mockResolvedValue(reply(200, JSON.stringify({ data: {} })));
    await apiClient.get("/users/me", { token: "tok-123" });
    await apiClient.get("/health");
    expect((fetchMock.mock.calls[0][1].headers as Record<string, string>).Authorization).toBe("Bearer tok-123");
    expect((fetchMock.mock.calls[1][1].headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it("sends a JSON body with a Content-Type header and the right method", async () => {
    fetchMock.mockResolvedValue(reply(201, JSON.stringify({ data: { id: "x" } })));
    await apiClient.post("/boards", { name: "Sprint" });
    await apiClient.patch("/boards/1", { name: "S2" });
    await apiClient.delete("/cards/1");
    const [post, patch, del] = fetchMock.mock.calls.map((call) => call[1]);
    expect(post.method).toBe("POST");
    expect(post.body).toBe(JSON.stringify({ name: "Sprint" }));
    expect((post.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(patch.method).toBe("PATCH");
    expect(del.method).toBe("DELETE");
    expect(del.body).toBeUndefined();
  });

  it("does not put the token in the URL or the error message", async () => {
    fetchMock.mockResolvedValue(reply(401, JSON.stringify({ error: "Token expired" })));
    const error = await rejectionOf(apiClient.get("/boards", { token: "secret-token" }));
    expect(fetchMock.mock.calls[0][0]).not.toContain("secret-token");
    expect(error.message).not.toContain("secret-token");
  });

  it("throws ApiError when the base URL is not configured", async () => {
    delete process.env.NEXT_PUBLIC_API_BASE_URL;
    await expect(apiClient.get("/boards")).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("apiClient static checks", () => {
  const libDir = path.join(__dirname, "..", "..", "lib");
  const source = fs.readFileSync(path.join(libDir, "apiClient.ts"), "utf8");
  const importedModules = Array.from(source.matchAll(/^\s*import[^;]*?from\s+["']([^"']+)["']/gm)).map(
    (match) => match[1],
  );

  it("AC-FR-FE-018.6: imports no AuthContext, no context module and no React", () => {
    expect(importedModules.length).toBeGreaterThan(0);
    for (const specifier of importedModules) {
      expect(specifier).not.toMatch(/AuthContext/i);
      expect(specifier).not.toMatch(/(^|\/)context(\/|$)/);
      expect(specifier).not.toMatch(/^react(-dom)?(\/|$)/);
    }
    expect(source).not.toMatch(/AuthContext|useAuth|localStorage|sessionStorage/);
  });

  it("AC-FR-FE-019.3: both base URL variables are read only in lib/apiClient.ts", () => {
    expect(source).toContain("process.env.API_BASE_URL");
    expect(source).toContain("process.env.NEXT_PUBLIC_API_BASE_URL");
    for (const file of ["errors.ts", "toast.ts", "constants.ts"]) {
      expect(fs.readFileSync(path.join(libDir, file), "utf8")).not.toMatch(/API_BASE_URL/);
    }
  });

  it("AC-EXT-001.3: no NEXT_PUBLIC_ variable name suggests a secret", () => {
    const names = Array.from(source.matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g)).map((match) => match[0]);
    expect(names).toEqual(expect.arrayContaining(["NEXT_PUBLIC_API_BASE_URL"]));
    for (const name of names) {
      expect(name).not.toMatch(/SECRET|TOKEN|PASSWORD|KEY/);
    }
  });
});
