"use client";

import { useId, useState, type FormEvent } from "react";
import BaseButton from "./shared/BaseButton";

/** A comment textarea used to add (R17) and to edit (R19). Waits for the server (FE-039):
 *  the typed text stays until the request succeeds. */

export const COMMENT_MAX_LENGTH = 2000;

export interface CommentFormProps {
  label: string;
  submitLabel: string;
  initialValue?: string;
  /** Resolves true when the server saved the text. */
  onSubmit: (content: string) => Promise<boolean>;
  onCancel?: () => void;
}

export default function CommentForm({ label, submitLabel, initialValue = "", onSubmit, onCancel }: CommentFormProps) {
  const id = useId();
  const [content, setContent] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const trimmed = content.trim();
    if (trimmed === "") {
      setError("Write a comment first.");
      return;
    }
    setError(null);
    setSubmitting(true);
    const saved = await onSubmit(trimmed);
    setSubmitting(false);
    if (saved) setContent(initialValue);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-slate-900">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        maxLength={COMMENT_MAX_LENGTH}
        value={content}
        disabled={submitting}
        onChange={(event) => setContent(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="rounded-md border border-slate-500 px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-red-900">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        {onCancel ? (
          <BaseButton variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </BaseButton>
        ) : null}
        <BaseButton type="submit" loading={submitting}>
          {submitLabel}
        </BaseButton>
      </div>
    </form>
  );
}
