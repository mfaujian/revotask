"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AddCardForm from "./AddCardForm";
import AddColumnForm from "./AddColumnForm";
import AnalyticsPanel from "./AnalyticsPanel";
import ConfirmDialog from "./ConfirmDialog";
import BoardColumn from "./BoardColumn";
import CardDetailModal from "./CardDetailModal";
import BoardHeader from "./BoardHeader";
import BoardSearch from "./BoardSearch";
import EmptyState from "./EmptyState";
import MembersPanel from "./MembersPanel";
import BaseButton from "./shared/BaseButton";
import { useBoardActions } from "../hooks/useBoardActions";
import { useCardSearch } from "../hooks/useCardSearch";
import { useDragAndDrop } from "../hooks/useDragAndDrop";
import { showSuccess } from "../lib/toast";
import type { CreateCardInput } from "../hooks/useBoardActions";
import type { BoardDetail, BoardMember, Card, ColumnWithCards } from "../types/api";

/** What the delete confirmation is about. */
type Deletion = { kind: "board" } | { kind: "column"; column: ColumnWithCards };

/** The confirmation text of design §4.7, or the server's 409 text while cards remain. */
function deletionMessage(deletion: Deletion, board: BoardDetail): { text: string; blocked: boolean } {
  const columns = deletion.kind === "board" ? board.columns : [deletion.column];
  const active = columns.reduce((total, column) => total + column.cards.length, 0);
  const subject = deletion.kind === "board" ? "Board" : "Column";
  if (active > 0) {
    return { text: `${subject} contains ${active} active card(s). Move or delete them first.`, blocked: true };
  }
  const text =
    deletion.kind === "board"
      ? `Delete board "${board.name}"? Its columns will be permanently deleted. This cannot be undone.`
      : `Delete column "${deletion.column.name}"? This cannot be undone.`;
  return { text, blocked: false };
}

/**
 * Client board state holder. Receives the board from the Server Component page as props
 * (FE-010) and renders columns and cards in `order`. Later tasks add drag-and-drop,
 * search, the card modal, members and administration here.
 */

export interface BoardViewProps {
  initialBoard: BoardDetail;
}

export default function BoardView({ initialBoard }: BoardViewProps) {
  const router = useRouter();
  const [board, setBoard] = useState<BoardDetail>(initialBoard);
  // A refresh of the page (router.refresh) delivers a newer server board: adopt it.
  const [serverBoard, setServerBoard] = useState(initialBoard);
  if (serverBoard !== initialBoard) {
    setServerBoard(initialBoard);
    setBoard(initialBoard);
  }
  const [addingColumn, setAddingColumn] = useState(false);
  const [openCardId, setOpenCardId] = useState<string | null>(null);
  // The column whose add-card form was opened from "Add member".
  const [addCardColumnId, setAddCardColumnId] = useState<string | null>(null);
  const actions = useBoardActions(board.id, setBoard);
  const { createColumn, createCard } = actions;
  const search = useCardSearch(board.id);
  // While searching, the shown cards are a subset, so neighbour orders would be wrong.
  const dragAndDrop = useDragAndDrop({ board, setBoard, dragDisabled: search.isActive });

  const columns = useMemo(
    () => [...board.columns].sort((a, b) => a.order - b.order),
    [board.columns],
  );

  /** Members and their card counts come from R05. A viewer who lost access leaves the board. */
  async function refreshMembership(): Promise<void> {
    if ((await actions.reloadBoard()) === "no-access") {
      showSuccess("You no longer have access to that board.");
      router.replace("/");
      router.refresh();
    }
  }

  async function handleAddMember(cardId: string, email: string): Promise<boolean> {
    const saved = await actions.updateCard(cardId, { assignee_email: email });
    if (saved) await refreshMembership();
    return saved !== null;
  }

  async function handleRemoveMember(member: BoardMember): Promise<void> {
    const cardIds = board.columns
      .flatMap((column) => column.cards)
      .filter((card) => card.assignee_id === member.id)
      .map((card) => card.id);
    await actions.removeMember(member, cardIds);
    // Also after a failure: the reload shows which assignments were already cleared.
    await refreshMembership();
  }

  const [deletion, setDeletion] = useState<Deletion | null>(null);
  const [busy, setBusy] = useState(false);
  const isAdministrator = board.role === "administrator";

  async function moveColumn(index: number, step: -1 | 1): Promise<void> {
    const ids = columns.map((column) => column.id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    setBusy(true);
    await actions.reorderColumns(ids);
    setBusy(false);
  }

  async function confirmDeletion(): Promise<void> {
    if (!deletion) return;
    setBusy(true);
    const deleted =
      deletion.kind === "board" ? await actions.deleteBoard() : await actions.deleteColumn(deletion.column.id);
    setBusy(false);
    setDeletion(null);
    if (!deleted) return;
    showSuccess(deletion.kind === "board" ? "Board deleted." : "Column deleted.");
    if (deletion.kind === "board") {
      router.replace("/");
      router.refresh();
    }
  }

  const confirmation = deletion ? deletionMessage(deletion, board) : null;

  async function handleCreateColumn(name: string): Promise<boolean> {
    return (await createColumn(name)) !== null;
  }

  async function handleCreateCard(columnId: string, input: CreateCardInput): Promise<boolean> {
    return (await createCard(columnId, input)) !== null;
  }

  // Read from the board state, so the modal follows saves, moves and reloads.
  const openCard = board.columns.flatMap((column) => column.cards).find((card) => card.id === openCardId);

  function handleOpenCard(card: Card): void {
    setOpenCardId(card.id);
  }

  const addColumnButton = <BaseButton onClick={() => setAddingColumn(true)}>Add column</BaseButton>;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4">
      <BoardHeader board={board} onDelete={() => setDeletion({ kind: "board" })} />
      {isAdministrator ? <AnalyticsPanel load={actions.loadAnalytics} /> : null}
      <MembersPanel
        board={board}
        onAddMember={handleAddMember}
        onRemoveMember={handleRemoveMember}
        onAddCard={columns[0] ? () => setAddCardColumnId(columns[0].id) : undefined}
      />
      <BoardSearch query={search.query} onChange={search.setQuery} />
      <div aria-live="polite" className="flex flex-col gap-1">
        {search.isActive ? (
          <p className="rounded-md border border-slate-300 bg-slate-100 p-2 text-sm text-slate-900">
            Dragging is turned off while you search.
          </p>
        ) : null}
        {search.result && search.result.cardIds.size === 0 ? (
          <p className="text-sm font-medium text-slate-900">No cards match &quot;{search.result.term}&quot;</p>
        ) : null}
      </div>

      {columns.length === 0 ? (
        <EmptyState title="No columns yet" action={addColumnButton} />
      ) : (
        <div className="flex items-start gap-4 overflow-x-auto pb-4">
          {columns.map((column, index) => (
            <BoardColumn
              key={column.id}
              column={column}
              onCreateCard={handleCreateCard}
              onOpenCard={handleOpenCard}
              visibleCardIds={search.result?.cardIds}
              controls={{
                onMoveLeft: !busy && index > 0 ? () => void moveColumn(index, -1) : undefined,
                onMoveRight: !busy && index < columns.length - 1 ? () => void moveColumn(index, 1) : undefined,
                onDelete: isAdministrator ? () => setDeletion({ kind: "column", column }) : undefined,
              }}
              dragAndDrop={dragAndDrop}
            />
          ))}
          <div className="flex-none">{addColumnButton}</div>
        </div>
      )}

      <ConfirmDialog
        open={deletion !== null}
        title={deletion?.kind === "board" ? "Delete this board?" : "Delete this column?"}
        message={confirmation?.text ?? ""}
        confirmLabel={deletion?.kind === "board" ? "Delete board" : "Delete column"}
        confirmDisabled={confirmation?.blocked}
        loading={busy}
        onConfirm={() => void confirmDeletion()}
        onCancel={() => setDeletion(null)}
      />

      {openCard ? (
        <CardDetailModal
          board={board}
          card={openCard}
          actions={actions}
          moving={dragAndDrop.inFlightCardIds.has(openCard.id)}
          onMove={(columnId) => void dragAndDrop.moveCard(openCard.id, columnId)}
          onDeleted={() => setOpenCardId(null)}
          onMembershipChange={refreshMembership}
          onClose={() => setOpenCardId(null)}
        />
      ) : null}

      {addCardColumnId ? (
        <AddCardForm
          columnName={columns.find((column) => column.id === addCardColumnId)?.name ?? ""}
          onClose={() => setAddCardColumnId(null)}
          onSubmit={(input) => handleCreateCard(addCardColumnId, input)}
        />
      ) : null}

      {addingColumn ? (
        <AddColumnForm onClose={() => setAddingColumn(false)} onSubmit={handleCreateColumn} />
      ) : null}
    </main>
  );
}
