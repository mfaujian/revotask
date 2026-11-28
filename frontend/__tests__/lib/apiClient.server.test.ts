/**
 * @jest-environment node
 *
 * apiClient in the server runtime (no `window`).
 * Covers AC-FR-FE-019.1 and the server-side success path of AC-FR-FE-018.3.
 */
import { apiClient } from "@/lib/apiClient";

const BROWSER_URL = "http://browser.test/api";
const SERVER_URL = "http://server.test/api/";

let fetchMock: jest.Mock<Promise<Response>, [string, RequestInit]>;
const savedEnv = {
  api: process.env.API_BASE_URL,
  pub: process.env.NEXT_PUBLIC_API_BASE_URL,
};

beforeEach(() => {
  process.env.API_BASE_URL = SERVER_URL;
  process.env.NEXT_PUBLIC_API_BASE_URL = BROWSER_URL;
  fetchMock = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ data: { id: "b1" } }),
  });
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  if (savedEnv.api === undefined) delete process.env.API_BASE_URL;
  else process.env.API_BASE_URL = savedEnv.api;
  if (savedEnv.pub === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL;
  else process.env.NEXT_PUBLIC_API_BASE_URL = savedEnv.pub;
});

describe("apiClient on the server", () => {
  it("AC-FR-FE-019.1: runs without window", () => {
    expect(typeof window).toBe("undefined");
  });

  it("AC-FR-FE-019.1: uses API_BASE_URL (not the public one), tolerating a trailing slash", async () => {
    await expect(apiClient.get("/boards/1", { token: "t" })).resolves.toEqual({ id: "b1" });
    expect(fetchMock.mock.calls[0][0]).toBe("http://server.test/api/boards/1");
  });

  it("sets cache no-store and forwards the token on the server", async () => {
    await apiClient.get("/boards", { token: "tok-1" });
    const init = fetchMock.mock.calls[0][1];
    expect(init.cache).toBe("no-store");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok-1");
  });
});
