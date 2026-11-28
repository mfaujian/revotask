"use client";

import { useId, useState, type FormEvent } from "react";
import BaseButton from "./shared/BaseButton";
import { PRIORITY_LABELS } from "../lib/constants";
import type { UpdateCardInput } from "../hooks/useBoardActions";
import type { Card, Priority } from "../types/api";

/** Edit title, description, priority and due date (R13). Sends only what changed and
 *  waits for the server (FE-039). */

const FIELD_CLASSES =
  "min-h-11 rounded-md border border-slate-500 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700";

/** The `datetime-local` value (browser-local time) for a UTC instant. */
export function toLocalInput(value: string | null): string {
  if (value === null) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export interface CardFormProps {
  card: Card;
  /** Resolves the saved card, or null when the request failed (already reported). */
  onSave: (input: UpdateCardInput) => Promise<Card | null>;
}

export default function CardForm({ card, onSave }: CardFormProps) {
  const id = useId();
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description ?? "");
  const [priority, setPriority] = useState<Priority>(card.priority);
  const [due, setDue] = useState(() => toLocalInput(card.due_date));
  const [message, setMessage] = useState<{ field: "title" | "form"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (title.trim() === "") {
      setMessage({ field: "title", text: "Card title is required." });
      return;
    }
    const changes: UpdateCardInput = {};
    if (title.trim() !== card.title) changes.title = title.trim();
    if (description !== (card.description ?? "")) changes.description = description === "" ? null : description;
    if (priority !== card.priority) changes.priority = priority;
    // Compared in input precision, so an untouched date is never rewritten.
    if (due !== toLocalInput(card.due_date)) {
      changes.due_date = due === "" ? null : new Date(due).toISOString();
    }
    if (Object.keys(changes).length === 0) {
      setMessage({ field: "form", text: "No changes to save." });
      return;
    }
    setMessage(null);
    setSubmitting(true);
    const saved = await onSave(changes);
    setSubmitting(false);
    if (saved) {
      setTitle(saved.title);
      setDescription(saved.description ?? "");
      setPriority(saved.priority);
      setDue(toLocalInput(saved.due_date));
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      <fieldset disabled={submitting} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-title`} className="text-sm font-medium text-slate-900">
            Title
          </label>
          <input
            id={`${id}-title`}
            value={title}
            maxLength={200}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={message?.field === "title" ? true : undefined}
            aria-describedby={message?.field === "title" ? `${id}-message` : undefined}
            className={FIELD_CLASSES}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-description`} className="text-sm font-medium text-slate-900">
            Description
          </label>
          <textarea
            id={`${id}-description`}
            rows={4}
            value={description}
            maxLength={5000}
            onChange={(event) => setDescription(event.target.value)}
            className={FIELD_CLASSES}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-priority`} className="text-sm font-medium text-slate-900">
            Priority
          </label>
          <select
            id={`${id}-priority`}
            value={priority}
            onChange={(event) => setPriority(event.target.value as Priority)}
            className={FIELD_CLASSES}
          >
            {(["low", "medium", "high"] as const).map((value) => (
              <option key={value} value={value}>
                {PRIORITY_LABELS[value]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-due`} className="text-sm font-medium text-slate-900">
            Due date
          </label>
          <input
            id={`${id}-due`}
            type="datetime-local"
            value={due}
            onChange={(event) => setDue(event.target.value)}
            className={FIELD_CLASSES}
          />
        </div>
      </fieldset>
      {message ? (
        <p id={`${id}-message`} role="alert" className="text-sm text-red-900">
          {message.text}
        </p>
      ) : null}
      <div className="flex justify-end">
        <BaseButton type="submit" loading={submitting}>
          Save card
        </BaseButton>
      </div>
    </form>
  );
}
