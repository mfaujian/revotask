/** T-WEB-03: AuthContext (FE-008, OA-1, design §4.2, AC-FR-FE-003.1, .4, AC-NFR-SEC-009.3). */
import fs from "fs";
import path from "path";
import { act, render, renderHook, screen } from "@testing-library/react";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { clearSession, createSession } from "@/lib/sessionActions";
import type { ReactNode } from "react";

const replace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));
jest.mock("@/lib/sessionActions", () => ({
  createSession: jest.fn(async () => undefined),
  clearSession: jest.fn(async () => undefined),
}));

const user = { id: "u1", email: "a@example.com", name: "Ana", created_at: "2025-01-01T00:00:00+00:00" };
const session = { token: "tok-seed", user };

function wrapperFor(initialSession: typeof session | null) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <AuthProvider initialSession={initialSession}>{children}</AuthProvider>;
  };
}

describe("AuthContext", () => {
  beforeEach(() => jest.clearAllMocks());

  it("is seeded from initialSession", () => {
    const { result } = renderHook(() => useAuth(), { wrapper: wrapperFor(session) });
    expect(result.current).toMatchObject({ user, token: "tok-seed", status: "authenticated" });
  });

  it("is unauthenticated without an initial session", () => {
    const { result } = renderHook(() => useAuth(), { wrapper: wrapperFor(null) });
    expect(result.current).toMatchObject({ user: null, token: null, status: "unauthenticated" });
  });

  it("login writes the cookie through createSession, then stores the session in memory", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: wrapperFor(null) });
    await act(async () => {
      await result.current.login({ access_token: "tok-new", user });
    });
    expect(createSession).toHaveBeenCalledWith("tok-new");
    expect(result.current).toMatchObject({ user, token: "tok-new", status: "authenticated" });
  });

  it("login keeps the session empty when createSession fails", async () => {
    (createSession as jest.Mock).mockRejectedValueOnce(new Error("cookie failed"));
    const { result } = renderHook(() => useAuth(), { wrapper: wrapperFor(null) });
    await act(async () => {
      await expect(result.current.login({ access_token: "tok-new", user })).rejects.toThrow();
    });
    expect(result.current.status).toBe("unauthenticated");
  });

  it("logout clears memory, calls clearSession and navigates to /login", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: wrapperFor(session) });
    await act(async () => {
      await result.current.logout();
    });
    expect(clearSession).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/login");
    expect(result.current).toMatchObject({ user: null, token: null, status: "unauthenticated" });
  });

  it("logout still clears memory and navigates when clearSession fails, and does not reject", async () => {
    (clearSession as jest.Mock).mockRejectedValueOnce(new Error("boom"));
    const { result } = renderHook(() => useAuth(), { wrapper: wrapperFor(session) });
    await act(async () => {
      await result.current.logout();
    });
    expect(result.current.status).toBe("unauthenticated");
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("setUser replaces the user and keeps the token", () => {
    const { result } = renderHook(() => useAuth(), { wrapper: wrapperFor(session) });
    act(() => result.current.setUser({ ...user, name: "Ana Maria" }));
    expect(result.current.user?.name).toBe("Ana Maria");
    expect(result.current.token).toBe("tok-seed");
  });

  it("FE-008, OA-1: never writes localStorage or sessionStorage", async () => {
    const setItem = jest.spyOn(Storage.prototype, "setItem");
    const { result } = renderHook(() => useAuth(), { wrapper: wrapperFor(null) });
    await act(async () => {
      await result.current.login({ access_token: "tok-new", user });
    });
    act(() => result.current.setUser({ ...user, name: "Other" }));
    await act(async () => {
      await result.current.logout();
    });
    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    setItem.mockRestore();
  });

  it("FE-008, OA-1: the source file does not reference browser storage", () => {
    const source = fs.readFileSync(path.join(__dirname, "..", "..", "context", "AuthContext.tsx"), "utf8");
    expect(source).not.toMatch(/localStorage|sessionStorage/);
  });

  it("useAuth throws outside the provider", () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    function Probe() {
      useAuth();
      return null;
    }
    expect(() => render(<Probe />)).toThrow(/AuthProvider/);
    spy.mockRestore();
  });

  it("renders children", () => {
    render(
      <AuthProvider initialSession={null}>
        <p>child</p>
      </AuthProvider>,
    );
    expect(screen.getByText("child")).toBeInTheDocument();
  });
});
