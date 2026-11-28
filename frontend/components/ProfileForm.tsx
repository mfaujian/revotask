"use client";

import { useId, useState, type FormEvent } from "react";
import BaseButton from "./shared/BaseButton";
import BaseModal from "./shared/BaseModal";
import { useAuth } from "../context/AuthContext";
import { useApiClient } from "../hooks/useApiClient";
import { useErrorHandler } from "../hooks/useErrorHandler";
import { isApiError, toUserMessage } from "../lib/errors";
import { showSuccess } from "../lib/toast";
import type { User } from "../types/api";

/**
 * Profile form for P6 /profile (design §8.2, R25). Name and email only, no password control.
 * Pre-populated from AuthContext. The saved state comes from the server response.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_MAX = 100;
const EMAIL_MAX = 254;

interface FieldErrors {
  name?: string;
  email?: string;
  form?: string;
}

const INPUT_CLASSES =
  "mt-1 block min-h-11 w-full rounded-md border border-slate-500 bg-white px-3 py-2 text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-60";

export default function ProfileForm() {
  const { user, setUser } = useAuth();
  const api = useApiClient();
  const handleError = useErrorHandler();
  const ids = { name: useId(), email: useId() };

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting || user === null) {
      return;
    }
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    const found: FieldErrors = {};
    if (trimmedName === "") {
      found.name = "Name is required.";
    } else if (trimmedName.length > NAME_MAX) {
      found.name = `Name must be at most ${NAME_MAX} characters.`;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail) || trimmedEmail.length > EMAIL_MAX) {
      found.email = "Enter a valid email address.";
    }

    // Send only the fields that changed.
    const body: { name?: string; email?: string } = {};
    if (trimmedName !== user.name) {
      body.name = trimmedName;
    }
    if (trimmedEmail.toLowerCase() !== user.email.toLowerCase()) {
      body.email = trimmedEmail;
    }
    if (Object.keys(found).length === 0 && Object.keys(body).length === 0) {
      found.form = "No changes to save.";
    }
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const updated = await api.patch<User>("/users/me", body);
      setUser(updated);
      setName(updated.name);
      setEmail(updated.email);
      showSuccess("Profile updated.");
    } catch (error) {
      if (isApiError(error) && error.statusCode === 409) {
        setErrors({ email: toUserMessage(error) });
      } else {
        handleError(error);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex flex-1 items-start justify-center p-4 sm:p-8">
      <BaseModal presentation="page" title="Your profile">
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
          </fieldset>
          {errors.form ? (
            <p role="alert" className="text-sm text-red-700">
              {errors.form}
            </p>
          ) : null}
          <BaseButton type="submit" loading={submitting}>
            Save changes
          </BaseButton>
        </form>
      </BaseModal>
    </main>
  );
}
