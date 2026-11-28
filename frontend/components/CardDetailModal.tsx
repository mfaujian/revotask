"use client";

import { useId, useState } from "react";
import CardForm from "./CardForm";
import CommentList from "./CommentList";
import ConfirmDialog from "./ConfirmDialog";
import DueDate from "./DueDate";
import MoveToControl from "./MoveToControl";
import BaseBadge from "./shared/BaseBadge";
import BaseButton from "./shared/BaseButton";
import BaseModal from "./shared/BaseModal";
import { useAuth } from "../context/AuthContext";
import { PRIORITY_BADGE_VARIANTS, PRIORITY_LABELS } from "../lib/constants";
import { isOverdue } from "../lib/cards";
import type { BoardActions, UpdateCardInput } from "../hooks/useBoardActions";
import type { BoardDetail, Card } from "../types/api";

/**
 * Card detail (design §8.11): edit, assignment, keyboard move, delete and comments.
 * Controls follow the viewer's role (FR-FE-022); the server still decides. Before an action
 * that clears a member's last active assignment, it warns that they will lose access.
 */

export interface CardDetailModalProps {
  board: BoardDetail;
  card: Card;
  actions: BoardActions;
  moving: boolean;
  onMove: (columnId: string) => void;
  onDeleted: () => void;
  /** An assignment or a card of the board changed who has access: reload it from R05. */
  onMembershipChange: () => Promise<void>;
  onClose: () => void;
}

export default function CardDetailModal({
  board,
  card,
  actions,
  moving,
  onMove,
  onDeleted,
  onMembershipChange,
  onClose,
}: CardDetailModalProps) {
  const { user } = useAuth();
  const selectId = useId();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingAssignee, setPendingAssignee] = useState<{ id: string | null } | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [chosenAssignee, setChosenAssignee] = useState<string | null>(null);

  const isAdministrator = board.role === "administrator";
  const assignee = board.members.find((member) => member.id === card.assignee_id);
  const isMine = card.assignee_id !== null && card.assignee_id === user?.id;
  const canDelete = isAdministrator || card.assignee_id === null || isMine;
  /** The assignee is a member and this card is their only active one on the board. */
  const losesAccess = assignee?.role === "member" && assignee.assigned_cards === 1;
  const lossWarning = losesAccess
    ? isMine
      ? "This is your last card on this board. You will lose access to the board."
      : `This is ${assignee.name}'s last card on this board. ${assignee.name} will lose access to the board.`
    : "";
  const selected = chosenAssignee ?? card.assignee_id ?? "";

  async function assign(assigneeId: string | null) {
    setAssigning(true);
    const saved = await actions.updateCard(card.id, { assignee_id: assigneeId });
    setAssigning(false);
    setPendingAssignee(null);
    if (saved) {
      setChosenAssignee(null);
      await onMembershipChange();
    }
  }

  function requestAssign(assigneeId: string | null) {
    if (assigneeId === card.assignee_id) return;
    if (losesAccess) setPendingAssignee({ id: assigneeId });
    else void assign(assigneeId);
  }

  async function confirmDelete() {
    setDeleting(true);
    const deleted = await actions.deleteCard(card.id);
    setDeleting(false);
    setConfirmingDelete(false);
    if (deleted) {
      onDeleted();
      await onMembershipChange();
    }
  }

  const save = (input: UpdateCardInput) => actions.updateCard(card.id, input);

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

          <CardForm card={card} onSave={save} />

          <section aria-label="Assignment" className="flex flex-col gap-2">
            <p className="text-sm text-slate-900">
              Assignee:{" "}
              <span className="font-medium">{card.assignee_id === null ? "Unassigned" : (assignee?.name ?? "Unknown")}</span>
            </p>
            <div className="flex flex-wrap items-end gap-2">
              {card.assignee_id === null && user ? (
                <BaseButton variant="secondary" loading={assigning} onClick={() => requestAssign(user.id)}>
                  Assign to me
                </BaseButton>
              ) : null}
              {isMine ? (
                <BaseButton variant="secondary" loading={assigning} onClick={() => requestAssign(null)}>
                  Unassign me
                </BaseButton>
              ) : null}
              {isAdministrator ? (
                <>
                  <div className="flex flex-col gap-1">
                    <label htmlFor={selectId} className="text-sm font-medium text-slate-900">
                      Assign to member
                    </label>
                    <select
                      id={selectId}
                      value={selected}
                      disabled={assigning}
                      onChange={(event) => setChosenAssignee(event.target.value)}
                      className="min-h-11 rounded-md border border-slate-500 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                    >
                      <option value="">Unassigned</option>
                      {board.members.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <BaseButton
                    variant="secondary"
                    loading={assigning}
                    disabled={selected === (card.assignee_id ?? "")}
                    onClick={() => requestAssign(selected === "" ? null : selected)}
                  >
                    Save assignee
                  </BaseButton>
                </>
              ) : null}
            </div>
          </section>

          <MoveToControl card={card} columns={board.columns} moving={moving} onMove={onMove} />

          {canDelete ? (
            <div>
              <BaseButton variant="destructive" onClick={() => setConfirmingDelete(true)}>
                Delete card
              </BaseButton>
            </div>
          ) : null}

          <CommentList cardId={card.id} actions={actions} />
        </div>
      </BaseModal>
      <ConfirmDialog
        open={confirmingDelete}
        title="Delete this card?"
        message={`Delete card "${card.title}"? This cannot be undone. ${lossWarning}`.trim()}
        confirmLabel="Confirm delete"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setConfirmingDelete(false)}
      />
      <ConfirmDialog
        open={pendingAssignee !== null}
        title="Access to the board will be removed"
        message={lossWarning}
        confirmLabel="Continue"
        loading={assigning}
        onConfirm={() => pendingAssignee && void assign(pendingAssignee.id)}
        onCancel={() => setPendingAssignee(null)}
      />
    </>
  );
}
