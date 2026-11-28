"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { clearSession, createSession } from "../lib/sessionActions";
import type { LoginResult, User } from "../types/api";

/**
 * Single client-side source of { user, token, status } (FE-008, OA-1).
 * The token lives in React state only. It is never written to browser storage.
 */

export type AuthStatus = "authenticated" | "unauthenticated";

export interface InitialSession {
  token: string;
  user: User;
}

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  status: AuthStatus;
  /** Writes the session cookie through the Server Action, then stores the session in memory. */
  login: (result: LoginResult) => Promise<void>;
  /** Clears memory, clears the cookie and navigates to /login. Never rejects. */
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  initialSession: InitialSession | null;
  children: ReactNode;
}

export function AuthProvider({ initialSession, children }: AuthProviderProps) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(initialSession?.token ?? null);
  const [user, setUserState] = useState<User | null>(initialSession?.user ?? null);
  const loggingOut = useRef(false);

  const login = useCallback(async (result: LoginResult): Promise<void> => {
    await createSession(result.access_token);
    setToken(result.access_token);
    setUserState(result.user);
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    if (loggingOut.current) {
      return;
    }
    loggingOut.current = true;
    setToken(null);
    setUserState(null);
    try {
      await clearSession();
    } catch {
      // The in-memory session is already cleared. The guard removes an expired cookie later.
    } finally {
      loggingOut.current = false;
    }
    router.replace("/login");
  }, [router]);

  const setUser = useCallback((next: User): void => {
    setUserState(next);
  }, []);

  const status: AuthStatus = token !== null && user !== null ? "authenticated" : "unauthenticated";

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, status, login, logout, setUser }),
    [user, token, status, login, logout, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return context;
}
