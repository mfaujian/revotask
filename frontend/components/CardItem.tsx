"use client";

import DueDate from "./DueDate";
import BaseBadge from "./shared/BaseBadge";
import BaseButton from "./shared/BaseButton";
import { PRIORITY_BADGE_VARIANTS, PRIORITY_LABELS } from "../lib/constants";
import type { CardDragProps } from "../hooks/useDragAndDrop";
import type { Card } from "../types/api";

/**
 * One card in a column. Read-only indicators computed from API fields (FE-016, FE-042):
 * priority, "Overdue" (due_date before the current UTC time) and "Completed" (completed_at set).
 * The due date is shown in the viewer's local time.
 */

export interface CardItemProps {
  card: Card;
  /** Opens the card detail (the modal is T-WEB-09). */
  onOpen: (card: Card) => void;
  /** From useDragAndDrop. */
  dragProps?: CardDragProps;
}

function isOverdue(dueDate: string | null): boolean {
  if (dueDate === null) return false;
  const due = Date.parse(dueDate);
  return !Number.isNaN(due) && due < Date.now();
}

export default function CardItem({ card, onOpen, dragProps }: CardItemProps) {
  return (
    <article
      {...dragProps}
      className="flex flex-col gap-2 rounded-md border border-slate-300 bg-white p-3 text-slate-900 shadow-sm"
    >
      <h3 className="break-words text-sm font-medium">{card.title}</h3>
      <div className="flex flex-wrap items-center gap-2">
        <BaseBadge variant={PRIORITY_BADGE_VARIANTS[card.priority]}>
          Priority: {PRIORITY_LABELS[card.priority]}
        </BaseBadge>
        {isOverdue(card.due_date) ? <BaseBadge variant="danger">Overdue</BaseBadge> : null}
        {card.completed_at ? <BaseBadge variant="success">Completed</BaseBadge> : null}
      </div>
      {card.due_date ? (
        <p className="text-xs text-slate-700">
          Due <DueDate value={card.due_date} />
        </p>
      ) : null}
      <div>
        <BaseButton
          variant="secondary"
          aria-label={`Open details for ${card.title}`}
          onClick={() => onOpen(card)}
        >
          Details
        </BaseButton>
      </div>
    </article>
  );
}
