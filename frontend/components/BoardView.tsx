"use client";

import { useMemo, useState } from "react";
import AddColumnForm from "./AddColumnForm";
import BoardColumn from "./BoardColumn";
import BoardHeader from "./BoardHeader";
import BoardSearch from "./BoardSearch";
import EmptyState from "./EmptyState";
import BaseButton from "./shared/BaseButton";
import { useBoardActions } from "../hooks/useBoardActions";
import { useCardSearch } from "../hooks/useCardSearch";
import { useDragAndDrop } from "../hooks/useDragAndDrop";
import type { CreateCardInput } from "../hooks/useBoardActions";
import type { BoardDetail, Card } from "../types/api";

/**
 * Client board state holder. Receives the board from the Server Component page as props
 * (FE-010) and renders columns and cards in `order`. Later tasks add drag-and-drop,
 * search, the card modal, members and administration here.
 */

export interface BoardViewProps {
  initialBoard: BoardDetail;
}

export default function BoardView({ initialBoard }: BoardViewProps) {
  const [board, setBoard] = useState<BoardDetail>(initialBoard);
  const [addingColumn, setAddingColumn] = useState(false);
  // T-WEB-09 renders the card detail modal for this id.
  const [, setOpenCardId] = useState<string | null>(null);
  const { createColumn, createCard } = useBoardActions(board.id, setBoard);
  const search = useCardSearch(board.id);
  // While searching, the shown cards are a subset, so neighbour orders would be wrong.
  const dragAndDrop = useDragAndDrop({ board, setBoard, dragDisabled: search.isActive });

  const columns = useMemo(
    () => [...board.columns].sort((a, b) => a.order - b.order),
    [board.columns],
  );

  async function handleCreateColumn(name: string): Promise<boolean> {
    return (await createColumn(name)) !== null;
  }

  async function handleCreateCard(columnId: string, input: CreateCardInput): Promise<boolean> {
    return (await createCard(columnId, input)) !== null;
  }

  function handleOpenCard(card: Card): void {
    setOpenCardId(card.id);
  }

  const addColumnButton = <BaseButton onClick={() => setAddingColumn(true)}>Add column</BaseButton>;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4">
      <BoardHeader board={board} />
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

      {addingColumn ? (
        <AddColumnForm onClose={() => setAddingColumn(false)} onSubmit={handleCreateColumn} />
      ) : null}
    </main>
  );
}
