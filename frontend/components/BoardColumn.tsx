"use client";

import { useState } from "react";
import AddCardForm from "./AddCardForm";
import CardItem from "./CardItem";
import EmptyState from "./EmptyState";
import BaseBadge from "./shared/BaseBadge";
import BaseButton from "./shared/BaseButton";
import type { CreateCardInput } from "../hooks/useBoardActions";
import type { UseDragAndDropResult } from "../hooks/useDragAndDrop";
import { WIP_LIMIT } from "../lib/constants";
import type { Card, ColumnWithCards } from "../types/api";

/**
 * One column. The WIP warning is visual only (FE-025): a warning badge and a highlighted
 * header when the column holds more than WIP_LIMIT active cards. No dialog, no blocking.
 * Soft-deleted cards are not in the board response, so they never count.
 */

export interface BoardColumnProps {
  column: ColumnWithCards;
  onCreateCard: (columnId: string, input: CreateCardInput) => Promise<boolean>;
  onOpenCard: (card: Card) => void;
  /** While searching: only these cards are shown. Counts and the WIP warning use all cards. */
  visibleCardIds?: ReadonlySet<string>;
  /** "Move left", "Move right" and, for the administrator, "Delete column". */
  controls?: {
    /** Absent at that end of the board, or while a reorder is saving. */
    onMoveLeft?: () => void;
    onMoveRight?: () => void;
    onDelete?: () => void;
  };
  /** From useDragAndDrop. */
  dragAndDrop?: Pick<UseDragAndDropResult, "dragOverColumnId" | "getCardDragProps" | "getColumnDropProps">;
}

export default function BoardColumn({
  column,
  onCreateCard,
  onOpenCard,
  visibleCardIds,
  controls,
  dragAndDrop,
}: BoardColumnProps) {
  const [adding, setAdding] = useState(false);
  const cards = [...column.cards].sort((a, b) => a.order - b.order);
  const overWip = cards.length > WIP_LIMIT;
  const shown = visibleCardIds ? cards.filter((card) => visibleCardIds.has(card.id)) : cards;
  const headingId = `column-${column.id}-heading`;
  const isDropTarget = dragAndDrop?.dragOverColumnId === column.id;

  const addButton = (
    <BaseButton onClick={() => setAdding(true)}>Add card</BaseButton>
  );

  return (
    <section
      aria-labelledby={headingId}
      data-wip-exceeded={overWip || undefined}
      data-drop-target={isDropTarget || undefined}
      {...dragAndDrop?.getColumnDropProps(column.id)}
      className={[
        "flex min-w-72 max-w-72 flex-none flex-col gap-3 rounded-lg border p-3",
        isDropTarget ? "border-blue-700 bg-blue-50 ring-2 ring-blue-700" : "border-slate-300 bg-slate-50",
      ].join(" ")}
    >
      <header
        className={[
          "flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2",
          overWip ? "border-amber-600 bg-amber-100" : "border-transparent",
        ].join(" ")}
      >
        <h2 id={headingId} className="break-words text-base font-semibold text-slate-900">
          {column.name}
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-700">
            {cards.length} {cards.length === 1 ? "card" : "cards"}
          </span>
          {overWip ? <BaseBadge variant="warning">WIP limit exceeded</BaseBadge> : null}
        </div>
      </header>

      {controls ? (
        <div className="flex flex-wrap gap-2">
          <BaseButton
            variant="secondary"
            aria-label={`Move left: ${column.name}`}
            disabled={!controls.onMoveLeft}
            onClick={controls.onMoveLeft}
          >
            Move left
          </BaseButton>
          <BaseButton
            variant="secondary"
            aria-label={`Move right: ${column.name}`}
            disabled={!controls.onMoveRight}
            onClick={controls.onMoveRight}
          >
            Move right
          </BaseButton>
          {controls.onDelete ? (
            <BaseButton variant="destructive" aria-label={`Delete column: ${column.name}`} onClick={controls.onDelete}>
              Delete
            </BaseButton>
          ) : null}
        </div>
      ) : null}

      {cards.length === 0 ? (
        <EmptyState title="No cards yet" action={addButton} />
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {shown.map((card) => (
              <li key={card.id}>
                <CardItem card={card} onOpen={onOpenCard} dragProps={dragAndDrop?.getCardDragProps(card)} />
              </li>
            ))}
          </ul>
          {shown.length === 0 ? <p className="text-sm text-slate-700">No matching cards</p> : null}
          <div>{addButton}</div>
        </>
      )}

      {adding ? (
        <AddCardForm
          columnName={column.name}
          onClose={() => setAdding(false)}
          onSubmit={(input) => onCreateCard(column.id, input)}
        />
      ) : null}
    </section>
  );
}
