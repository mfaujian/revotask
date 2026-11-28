"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import BaseButton from "./shared/BaseButton";
import BaseModal from "./shared/BaseModal";

/** "Add column" form in an overlay BaseModal (design §8.4, §8.5.1). Not optimistic. */

export interface AddColumnFormProps {
  /** Resolves true when the server created the column. Failures are toasted by the caller. */
  onSubmit: (name: string) => Promise<boolean>;
  onClose: () => void;
}

export default function AddColumnForm({ onSubmit, onClose }: AddColumnFormProps) {
  const fieldId = useId();
  const errorId = `${fieldId}-error`;
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === "") {
      setError("Column name is required.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      if (await onSubmit(trimmed)) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <BaseModal title="Add column" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={fieldId} className="text-sm font-medium text-slate-900">
            Column name
          </label>
          <input
            id={fieldId}
            type="text"
            value={name}
            maxLength={100}
            disabled={submitting}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => setName(event.target.value)}
            className="min-h-11 rounded-md border border-slate-500 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          />
          {error ? (
            <p id={errorId} role="alert" className="text-sm text-red-900">
              {error}
            </p>
          ) : null}
        </div>
        <div className="flex justify-end gap-2">
          <BaseButton variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </BaseButton>
          <BaseButton type="submit" loading={submitting}>
            Create column
          </BaseButton>
        </div>
      </form>
    </BaseModal>
  );
}
