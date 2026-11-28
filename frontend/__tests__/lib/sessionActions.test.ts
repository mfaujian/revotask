/**
 * @jest-environment node
 *
 * T-WEB-03: session cookie attributes (design §9.3, AC-FR-FE-003.3, AC-NFR-SEC-009.3).
 */
import { clearSession, createSession } from "@/lib/sessionActions";

const store = { set: jest.fn(), delete: jest.fn() };

jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => store),
}));

function makeToken(exp: number): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "HS256" })}.${part({ sub: "u1", exp })}.sig`;
}

const env = process.env as Record<string, string | undefined>;
const originalNodeEnv = env.NODE_ENV;

describe("sessionActions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(new Date("2030-01-01T00:00:00Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
    env.NODE_ENV = originalNodeEnv;
  });

  it("createSession sets an HttpOnly, SameSite=Lax, Path=/ cookie with Max-Age from exp", async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeToken(exp);
    await createSession(token);
    expect(store.set).toHaveBeenCalledWith(
      "revotask_token",
      token,
      expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 3600 }),
    );
  });

  it("is Secure in production", async () => {
    env.NODE_ENV = "production";
    await createSession(makeToken(Math.floor(Date.now() / 1000) + 60));
    expect(store.set.mock.calls[0][2].secure).toBe(true);
  });

  it("is not Secure outside production", async () => {
    env.NODE_ENV = "development";
    await createSession(makeToken(Math.floor(Date.now() / 1000) + 60));
    expect(store.set.mock.calls[0][2].secure).toBe(false);
  });

  it("refuses an expired or unreadable token without echoing it", async () => {
    const expired = makeToken(Math.floor(Date.now() / 1000) - 10);
    const failure = await createSession(expired).catch((error: Error) => error);
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toMatch(/expired or unreadable/);
    expect((failure as Error).message).not.toContain(expired);
    await expect(createSession("garbage")).rejects.toThrow();
    expect(store.set).not.toHaveBeenCalled();
  });

  it("clearSession deletes the cookie at Path=/", async () => {
    await clearSession();
    expect(store.delete).toHaveBeenCalledWith({ name: "revotask_token", path: "/" });
  });
});
