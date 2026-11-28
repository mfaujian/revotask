"use client";

import { useId, useState } from "react";
import ConfirmDialog from "./ConfirmDialog";
import InviteMemberForm from "./InviteMemberForm";
import BaseBadge from "./shared/BaseBadge";
import BaseButton from "./shared/BaseButton";
import type { BoardDetail, BoardMember, Card } from "../types/api";

/** The board's administrator and members, from R05 (design §4.3, FR-FE-022). Only the
 *  administrator gets "Add member" and "Remove". */

export interface MembersPanelProps {
  board: BoardDetail;
  onAddMember: (cardId: string, email: string) => Promise<boolean>;
  onRemoveMember: (member: BoardMember) => Promise<void>;
  /** Opens the existing add-card form. Absent when the board has no column. */
  onAddCard?: () => void;
}

export default function MembersPanel({ board, onAddMember, onRemoveMember, onAddCard }: MembersPanelProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<BoardMember | null>(null);
  const [working, setWorking] = useState(false);
  const isAdministrator = board.role === "administrator";
  const unassigned: Card[] = board.columns
    .flatMap((column) => column.cards)
    .filter((card) => card.assignee_id === null);

  async function confirmRemove() {
    if (!removing) return;
    setWorking(true);
    await onRemoveMember(removing);
    setWorking(false);
    setRemoving(null);
  }

  return (
    <div className="flex flex-col gap-2">
      <div>
        <BaseButton
          variant="secondary"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          onClick={() => setOpen((value) => !value)}
        >
          Members ({board.members.length})
        </BaseButton>
      </div>
      {open ? (
        <section
          id={listId}
          aria-label="Members"
          className="flex w-full max-w-xl flex-col gap-3 rounded-md border border-slate-300 bg-white p-3"
        >
          <ul className="flex flex-col gap-2">
            {board.members.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center gap-2 text-sm text-slate-900">
                <span className="font-medium">{member.name}</span>
                <span className="break-all text-slate-700">{member.email}</span>
                <BaseBadge variant={member.role === "administrator" ? "info" : "neutral"}>
                  {member.role === "administrator" ? "Administrator" : "Member"}
                </BaseBadge>
                {isAdministrator && member.role === "member" ? (
                  <BaseButton
                    variant="destructive"
                    className="ml-auto"
                    aria-label={`Remove member ${member.name}`}
                    onClick={() => setRemoving(member)}
                  >
                    Remove
                  </BaseButton>
                ) : null}
              </li>
            ))}
          </ul>
          {isAdministrator ? (
            <div>
              <BaseButton onClick={() => setInviting(true)}>Add member</BaseButton>
            </div>
          ) : null}
        </section>
      ) : null}

      {inviting ? (
        <InviteMemberForm
          unassignedCards={unassigned}
          onSubmit={onAddMember}
          onClose={() => setInviting(false)}
          onAddCard={
            onAddCard
              ? () => {
                  setInviting(false);
                  onAddCard();
                }
              : undefined
          }
        />
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        title="Remove this member?"
        message={
          removing
            ? `All of ${removing.name}'s active card assignments on this board will be cleared, and their access to the board will be revoked.`
            : ""
        }
        confirmLabel="Remove member"
        loading={working}
        onConfirm={() => void confirmRemove()}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
