"use client";

import { useState } from "react";
import CardForm from "./CardForm";
import CommentList from "./CommentList";
import ConfirmDialog from "./ConfirmDialog";
import DueDate from "./DueDate";
import MoveToControl from "./MoveToControl";
import BaseBadge from "./shared/BaseBadge";
import BaseButton from "./shared/BaseButton";
import BaseModal from "./shared/BaseModal";
import { PRIORITY_BADGE_VARIANTS, PRIORITY_LABELS } from "../lib/constants";
import { isOverdue } from "../lib/cards";
import type { BoardActions } from "../hooks/useBoardActions";
import type { BoardDetail, Card } from "../types/api";

/** Card detail (design §8.11): edit, keyboard move, delete and comments. */

export interface CardDetailModalProps {
  board: BoardDetail;
  card: Card;
  actions: BoardActions;
  moving: boolean;
  onMove: (columnId: string) => void;
  onDeleted: () => void;
  onClose: () => void;
}

export default function CardDetailModal({
  board,
  card,
  actions,
  moving,
  onMove,
  onDeleted,
  onClose,
}: CardDetailModalProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    setDeleting(true);
    const deleted = await actions.deleteCard(card.id);
    setDeleting(false);
    setConfirmingDelete(false);
    if (deleted) onDeleted();
  }

  return (
    <>
      <BaseModal title={card.title} onClose={onClose}>
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <BaseBadge variant={PRIORITY_BADGE_VARIANTS[card.priority]}>
              Priority: {PRIORITY_LABELS[card.priority]}
            </BaseBadge>
            {isOverdue(card.due_date) ? <BaseBadge variant="danger">Overdue</BaseBadge> : null}
            {card.completed_at ? <BaseBadge variant="success">Completed</BaseBadge> : null}
            {card.due_date ? (
              <span className="text-sm text-slate-700">
                Due <DueDate value={card.due_date} />
              </span>
            ) : null}
          </div>

          <CardForm card={card} onSave={(input) => actions.updateCard(card.id, input)} />

          <MoveToControl card={card} columns={board.columns} moving={moving} onMove={onMove} />

          <div>
            <BaseButton variant="destructive" onClick={() => setConfirmingDelete(true)}>
              Delete card
            </BaseButton>
          </div>

          <CommentList cardId={card.id} actions={actions} />
        </div>
      </BaseModal>
      <ConfirmDialog
        open={confirmingDelete}
        title="Delete this card?"
        message={`Delete card "${card.title}"? This cannot be undone.`}
        confirmLabel="Confirm delete"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setConfirmingDelete(false)}
      />
    </>
  );
}
