"use client";

import { useId, useState, type FormEvent } from "react";
import BaseButton from "./shared/BaseButton";
import BaseModal from "./shared/BaseModal";
import type { Card } from "../types/api";

/** "Add member" (design §4.3): an email and one unassigned active card, so adding a member
 *  never replaces someone's assignment. Not optimistic. */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FIELD_CLASSES =
  "min-h-11 rounded-md border border-slate-500 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700";

export interface InviteMemberFormProps {
  /** The board's active cards that have no assignee. */
  unassignedCards: Card[];
  /** Resolves true when the server saved the assignment. Failures are toasted by the caller. */
  onSubmit: (cardId: string, email: string) => Promise<boolean>;
  /** Opens the existing add-card form. Absent when the board has no column to add to. */
  onAddCard?: () => void;
  onClose: () => void;
}

export default function InviteMemberForm({ unassignedCards, onSubmit, onAddCard, onClose }: InviteMemberFormProps) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [chosen, setChosen] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const cardId = unassignedCards.some((card) => card.id === chosen) ? chosen : (unassignedCards[0]?.id ?? "");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || cardId === "") return;
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setError(null);
    setSubmitting(true);
    const saved = await onSubmit(cardId, email.trim());
    setSubmitting(false);
    if (saved) onClose();
  }

  if (unassignedCards.length === 0) {
    return (
      <BaseModal title="Add member" onClose={onClose}>
        <p className="mb-4 text-sm text-slate-900">
          A member joins a board by being assigned a card, and every card here already has an
          assignee or the board has no cards.{" "}
          {onAddCard ? "Create an unassigned card first." : "Add a column and a card first."}
        </p>
        <div className="flex justify-end gap-2">
          <BaseButton variant="secondary" onClick={onClose}>
            Cancel
          </BaseButton>
          {onAddCard ? <BaseButton onClick={onAddCard}>Add card</BaseButton> : null}
        </div>
      </BaseModal>
    );
  }

  return (
    <BaseModal title="Add member" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-email`} className="text-sm font-medium text-slate-900">
            Member email
          </label>
          <input
            id={`${id}-email`}
            type="email"
            value={email}
            maxLength={254}
            disabled={submitting}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={FIELD_CLASSES}
          />
          {error ? (
            <p id={`${id}-error`} role="alert" className="text-sm text-red-900">
              {error}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-card`} className="text-sm font-medium text-slate-900">
            Card to assign
          </label>
          <select
            id={`${id}-card`}
            value={cardId}
            disabled={submitting}
            onChange={(event) => setChosen(event.target.value)}
            className={FIELD_CLASSES}
          >
            {unassignedCards.map((card) => (
              <option key={card.id} value={card.id}>
                {card.title}
              </option>
            ))}
          </select>
        </div>
        <div className="flex justify-end gap-2">
          <BaseButton variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </BaseButton>
          <BaseButton type="submit" loading={submitting}>
            Add member
          </BaseButton>
        </div>
      </form>
    </BaseModal>
  );
}
