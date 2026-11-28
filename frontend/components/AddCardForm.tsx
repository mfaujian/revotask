"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import BaseButton from "./shared/BaseButton";
import BaseModal from "./shared/BaseModal";
import type { CreateCardInput } from "../hooks/useBoardActions";
import type { Priority } from "../types/api";

/** "Add card" form in an overlay BaseModal (design §8.4, §8.5.1). Not optimistic. */

export interface AddCardFormProps {
  columnName: string;
  /** Resolves true when the server created the card. Failures are toasted by the caller. */
  onSubmit: (input: CreateCardInput) => Promise<boolean>;
  onClose: () => void;
}

const FIELD_CLASSES =
  "min-h-11 rounded-md border border-slate-500 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700";

export default function AddCardForm({ columnName, onSubmit, onClose }: AddCardFormProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const errorId = `${baseId}-title-error`;
  const priorityId = `${baseId}-priority`;
  const dueId = `${baseId}-due`;
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [due, setDue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed === "") {
      setError("Card title is required.");
      return;
    }
    setError(null);
    const input: CreateCardInput = { title: trimmed, priority };
    if (due !== "") {
      const date = new Date(due);
      if (!Number.isNaN(date.getTime())) {
        input.due_date = date.toISOString();
      }
    }
    setSubmitting(true);
    try {
      if (await onSubmit(input)) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <BaseModal title={`Add card to ${columnName}`} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={titleId} className="text-sm font-medium text-slate-900">
            Title
          </label>
          <input
            id={titleId}
            type="text"
            value={title}
            maxLength={200}
            disabled={submitting}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => setTitle(event.target.value)}
            className={FIELD_CLASSES}
          />
          {error ? (
            <p id={errorId} role="alert" className="text-sm text-red-900">
              {error}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={priorityId} className="text-sm font-medium text-slate-900">
            Priority
          </label>
          <select
            id={priorityId}
            value={priority}
            disabled={submitting}
            onChange={(event) => setPriority(event.target.value as Priority)}
            className={FIELD_CLASSES}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={dueId} className="text-sm font-medium text-slate-900">
            Due date
          </label>
          <input
            id={dueId}
            type="datetime-local"
            value={due}
            disabled={submitting}
            onChange={(event) => setDue(event.target.value)}
            className={FIELD_CLASSES}
          />
        </div>
        <div className="flex justify-end gap-2">
          <BaseButton variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </BaseButton>
          <BaseButton type="submit" loading={submitting}>
            Create card
          </BaseButton>
        </div>
      </form>
    </BaseModal>
  );
}
