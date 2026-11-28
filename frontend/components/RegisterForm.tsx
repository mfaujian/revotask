"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BaseButton from "./shared/BaseButton";
import BaseModal from "./shared/BaseModal";
import { useApiClient } from "../hooks/useApiClient";
import { useErrorHandler } from "../hooks/useErrorHandler";
import { isApiError } from "../lib/errors";
import { showSuccess } from "../lib/toast";
import type { User } from "../types/api";

/**
 * Register form for P1 /register (design §8.2, §8.4, FE-034, FE-036).
 * Not optimistic (FE-039). No automatic sign-in: success goes to /login.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_MAX = 100;
const EMAIL_MAX = 254;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
export const EMAIL_TAKEN_MESSAGE = "Email already registered";

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

const INPUT_CLASSES =
  "mt-1 block min-h-11 w-full rounded-md border border-slate-500 bg-white px-3 py-2 text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-60";

function validate(name: string, email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (name.trim() === "") {
    errors.name = "Name is required.";
  } else if (name.trim().length > NAME_MAX) {
    errors.name = `Name must be at most ${NAME_MAX} characters.`;
  }
  if (!EMAIL_PATTERN.test(email.trim()) || email.trim().length > EMAIL_MAX) {
    errors.email = "Enter a valid email address.";
  }
  if (password.length < PASSWORD_MIN) {
    errors.password = `Password must be at least ${PASSWORD_MIN} characters.`;
  } else if (password.length > PASSWORD_MAX) {
    errors.password = `Password must be at most ${PASSWORD_MAX} characters.`;
  }
  return errors;
}

export default function RegisterForm() {
  const router = useRouter();
  const api = useApiClient();
  const handleError = useErrorHandler();
  const ids = { name: useId(), email: useId(), password: useId() };

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) {
      return;
    }
    const found = validate(name, email, password);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await api.post<User>("/auth/register", {
        name: name.trim(),
        email: email.trim(),
        password,
      });
      showSuccess("Account created. Please log in.");
      router.push("/login");
    } catch (error) {
      setSubmitting(false);
      if (isApiError(error) && error.statusCode === 409) {
        setErrors({ email: EMAIL_TAKEN_MESSAGE });
        return;
      }
      handleError(error);
    }
  }

  return (
    <main className="flex flex-1 items-start justify-center p-4 sm:p-8">
      <BaseModal presentation="page" title="Create your account">
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <fieldset disabled={submitting} className="flex flex-col gap-4">
            <div>
              <label htmlFor={ids.name} className="text-sm font-medium">
                Name
              </label>
              <input
                id={ids.name}
                type="text"
                autoComplete="name"
                maxLength={NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? `${ids.name}-error` : undefined}
                className={INPUT_CLASSES}
              />
              {errors.name ? (
                <p id={`${ids.name}-error`} role="alert" className="mt-1 text-sm text-red-700">
                  {errors.name}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor={ids.email} className="text-sm font-medium">
                Email
              </label>
              <input
                id={ids.email}
                type="email"
                autoComplete="email"
                maxLength={EMAIL_MAX}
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
                autoComplete="new-password"
                maxLength={PASSWORD_MAX}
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
            Create account
          </BaseButton>
        </form>
        <p className="mt-4 text-sm">
          Already have an account?{" "}
          <Link href="/login" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-1 font-medium text-blue-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700">
            Log in
          </Link>
        </p>
      </BaseModal>
    </main>
  );
}
