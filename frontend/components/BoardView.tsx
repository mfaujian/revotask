"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import AddCardForm from "./AddCardForm";
import AddColumnForm from "./AddColumnForm";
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
import type { BoardDetail, BoardMember, Card } from "../types/api";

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
      <BoardHeader board={board} />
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
          {columns.map((column) => (
            <BoardColumn
              key={column.id}
              column={column}
              onCreateCard={handleCreateCard}
              onOpenCard={handleOpenCard}
              visibleCardIds={search.result?.cardIds}
              dragAndDrop={dragAndDrop}
            />
          ))}
          <div className="flex-none">{addColumnButton}</div>
        </div>
      )}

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
