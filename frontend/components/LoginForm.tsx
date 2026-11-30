"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppBrand from "./AppBrand";
import BaseButton from "./shared/BaseButton";
import BaseModal from "./shared/BaseModal";
import { useAuth } from "../context/AuthContext";
import { useApiClient } from "../hooks/useApiClient";
import { useErrorHandler } from "../hooks/useErrorHandler";
import type { LoginResult } from "../types/api";

/**
 * Login form for P2 /login (design §8.2, §8.4, FE-008, FE-011, FE-034).
 * The token is only passed to AuthContext.login. It is never logged, shown or put in a URL.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const SESSION_EXPIRED_NOTICE = "Your session expired. Please log in again.";

interface FieldErrors {
  email?: string;
  password?: string;
}

const INPUT_CLASSES =
  "mt-1 block min-h-11 w-full rounded-md border border-slate-500 bg-white px-3 py-2 text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-60";

export interface LoginFormProps {
  /** The `reason` search parameter passed by the page. */
  reason?: string;
}

export default function LoginForm({ reason }: LoginFormProps) {
  const router = useRouter();
  const { login, logout } = useAuth();
  const api = useApiClient();
  const handleError = useErrorHandler();
  const ids = { email: useId(), password: useId() };

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  // Kept in state because logout() replaces the URL and drops the search parameter.
  const [expired] = useState(reason === "expired");
  const clearedStaleSession = useRef(false);

  useEffect(() => {
    if (!expired || clearedStaleSession.current) {
      return;
    }
    clearedStaleSession.current = true;
    void logout();
  }, [expired, logout]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) {
      return;
    }
    const found: FieldErrors = {};
    if (!EMAIL_PATTERN.test(email.trim())) {
      found.email = "Enter a valid email address.";
    }
    if (password === "") {
      found.password = "Password is required.";
    }
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.post<LoginResult>("/auth/login", {
        email: email.trim(),
        password,
      });
      await login(result);
      router.replace("/");
      router.refresh();
    } catch (error) {
      setSubmitting(false);
      // A 401 here means rejected credentials: show the backend message and stay on /login.
      handleError(error, { credentialFailure: true });
    }
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-start gap-6 p-4 sm:p-8">
      <AppBrand />
      <BaseModal presentation="page" title="Log in">
        {expired ? (
          <p role="status" className="mb-4 rounded-md border border-slate-300 bg-slate-100 p-3 text-sm">
            {SESSION_EXPIRED_NOTICE}
          </p>
        ) : null}
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <fieldset disabled={submitting} className="flex flex-col gap-4">
            <div>
              <label htmlFor={ids.email} className="text-sm font-medium">
                Email
              </label>
              <input
                id={ids.email}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? `${ids.email}-error` : undefined}
                className={INPUT_CLASSES}
              />
              {errors.email ? (
                <p id={`${ids.email}-error`} role="alert" className="mt-1 text-sm text-red-700">
                  {errors.email}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor={ids.password} className="text-sm font-medium">
                Password
              </label>
              <input
                id={ids.password}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? `${ids.password}-error` : undefined}
                className={INPUT_CLASSES}
              />
              {errors.password ? (
                <p id={`${ids.password}-error`} role="alert" className="mt-1 text-sm text-red-700">
                  {errors.password}
                </p>
              ) : null}
            </div>
          </fieldset>
          <BaseButton type="submit" loading={submitting}>
            Log in
          </BaseButton>
        </form>
        <p className="mt-4 text-sm">
          No account yet?{" "}
          <Link href="/register" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-1 font-medium text-blue-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700">
            Register
          </Link>
        </p>
      </BaseModal>
    </main>
  );
}
