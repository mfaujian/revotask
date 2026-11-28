"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Dispatch, DragEvent, SetStateAction } from "react";
import { useApiClient } from "./useApiClient";
import { useErrorHandler } from "./useErrorHandler";
import { CARD_ORDER_SPACING } from "../lib/constants";
import type { BoardDetail, Card } from "../types/api";

/**
 * Native HTML5 drag-and-drop with optimistic moves and rollback (design §8.8, FE-021 to
 * FE-024). Owns drag state, drop handling, the proposed order, R15 and rollback. It builds
 * no toast: failures go to useErrorHandler.
 *
 * Rollback restores only the moved card, from the copy taken before the move, so a failed
 * request cannot undo another card's move that is still in flight or already saved.
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DRAG_TYPE = "text/plain";

export interface CardDragProps {
  draggable: boolean;
  "data-card-id": string;
  onDragStart: (event: DragEvent<HTMLElement>) => void;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
}

export interface ColumnDropProps {
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
}

export interface UseDragAndDropResult {
  draggingCardId: string | null;
  dragOverColumnId: string | null;
  inFlightCardIds: ReadonlySet<string>;
  getCardDragProps: (card: Card) => CardDragProps;
  getColumnDropProps: (columnId: string) => ColumnDropProps;
  /**
   * Move a card to `index` among the other cards of the column (default: the end).
   * The same path serves dragging and the keyboard control. Resolves true once saved.
   */
  moveCard: (cardId: string, columnId: string, index?: number) => Promise<boolean>;
}

export interface UseDragAndDropOptions {
  board: BoardDetail;
  setBoard: Dispatch<SetStateAction<BoardDetail>>;
  /** Turns dragging off, for example while a search shows only part of the board. */
  dragDisabled?: boolean;
}

function otherCards(board: BoardDetail, columnId: string, cardId: string | null): Card[] {
  const column = board.columns.find((item) => item.id === columnId);
  return (column?.cards ?? []).filter((card) => card.id !== cardId).sort((a, b) => a.order - b.order);
}

/** The order that places a card at `index` among `siblings` (design §8.8 step 4). */
export function proposeOrder(siblings: readonly Card[], index: number): number {
  const before = siblings[index - 1];
  const after = siblings[index];
  if (!before && !after) return CARD_ORDER_SPACING;
  if (!before) return after.order / 2;
  if (!after) return before.order + CARD_ORDER_SPACING;
  return (before.order + after.order) / 2;
}

/** The board with `card` removed from wherever it is and placed in `card.column_id`. */
function placeCard(board: BoardDetail, card: Card): BoardDetail {
  return {
    ...board,
    columns: board.columns.map((column) => {
      const cards = column.cards.filter((item) => item.id !== card.id);
      if (column.id === card.column_id) {
        cards.push(card);
        cards.sort((a, b) => a.order - b.order);
      }
      return { ...column, cards };
    }),
  };
}

function isBelowMiddle(element: Element, clientY: number): boolean {
  const box = element.getBoundingClientRect();
  return clientY > box.top + box.height / 2;
}

export function useDragAndDrop({
  board,
  setBoard,
  dragDisabled = false,
}: UseDragAndDropOptions): UseDragAndDropResult {
  const api = useApiClient();
  const handleError = useErrorHandler();
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);
  const [inFlightCardIds, setInFlightCardIds] = useState<ReadonlySet<string>>(() => new Set());
  /** Checked synchronously, before React re-renders (FE-024). */
  const inFlight = useRef(new Map<string, AbortController>());
  const dragged = useRef<string | null>(null);
  const target = useRef<{ columnId: string; index: number } | null>(null);

  useEffect(() => {
    const requests = inFlight.current;
    return () => requests.forEach((controller) => controller.abort());
  }, []);

  const endDrag = useCallback((): void => {
    dragged.current = null;
    target.current = null;
    setDraggingCardId(null);
    setDragOverColumnId(null);
  }, []);

  const moveCard = useCallback(
    async (cardId: string, columnId: string, index?: number): Promise<boolean> => {
      if (!UUID_PATTERN.test(cardId) || !UUID_PATTERN.test(columnId)) return false;
      if (inFlight.current.has(cardId)) return false;
      const previous = board.columns.flatMap((column) => column.cards).find((card) => card.id === cardId);
      if (!previous || !board.columns.some((column) => column.id === columnId)) return false;

      const siblings = otherCards(board, columnId, cardId);
      const slot = Math.min(Math.max(index ?? siblings.length, 0), siblings.length);
      const currentSlot = siblings.filter((card) => card.order < previous.order).length;
      if (previous.column_id === columnId && slot === currentSlot) return false;
      const order = proposeOrder(siblings, slot);
      if (!Number.isFinite(order) || order <= 0) return false;

      const controller = new AbortController();
      inFlight.current.set(cardId, controller);
      setInFlightCardIds(new Set(inFlight.current.keys()));
      setBoard((current) => placeCard(current, { ...previous, column_id: columnId, order }));

      try {
        let saved: Card;
        try {
          saved = await api.patch<Card>(
            `/cards/${cardId}/position`,
            { column_id: columnId, order },
            { signal: controller.signal },
          );
        } catch (error) {
          if (!controller.signal.aborted) {
            setBoard((current) => placeCard(current, previous));
            handleError(error);
          }
          return false;
        }
        setBoard((current) => placeCard(current, saved));
        if (saved.order !== order) {
          // The server may have re-indexed the column, so the neighbours changed too.
          try {
            const fresh = await api.get<BoardDetail>(`/boards/${board.id}`, { signal: controller.signal });
            setBoard(fresh);
          } catch (error) {
            if (!controller.signal.aborted) handleError(error);
          }
        }
        return true;
      } finally {
        inFlight.current.delete(cardId);
        setInFlightCardIds(new Set(inFlight.current.keys()));
      }
    },
    [api, board, handleError, setBoard],
  );

  const hover = useCallback((columnId: string, index: number): void => {
    target.current = { columnId, index };
    setDragOverColumnId(columnId);
  }, []);

  const drop = useCallback(
    (event: DragEvent<HTMLElement>, columnId: string): void => {
      event.preventDefault();
      event.stopPropagation();
      const cardId = event.dataTransfer.getData(DRAG_TYPE) || dragged.current;
      const index = target.current?.columnId === columnId ? target.current.index : undefined;
      endDrag();
      if (cardId && !dragDisabled) void moveCard(cardId, columnId, index);
    },
    [dragDisabled, endDrag, moveCard],
  );

  const getCardDragProps = useCallback(
    (card: Card): CardDragProps => ({
      draggable: !dragDisabled && !inFlightCardIds.has(card.id),
      "data-card-id": card.id,
      onDragStart: (event) => {
        if (dragDisabled || inFlight.current.has(card.id)) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.setData(DRAG_TYPE, card.id);
        event.dataTransfer.effectAllowed = "move";
        dragged.current = card.id;
        setDraggingCardId(card.id);
      },
      onDragOver: (event) => {
        if (dragDisabled) return;
        event.preventDefault();
        event.stopPropagation();
        const siblings = otherCards(board, card.column_id, dragged.current);
        const position = siblings.findIndex((item) => item.id === card.id);
        if (position === -1) {
          // Over the dragged card itself: keep it where it is.
          const own = siblings.filter((item) => item.order < card.order).length;
          hover(card.column_id, own);
          return;
        }
        hover(card.column_id, position + (isBelowMiddle(event.currentTarget, event.clientY) ? 1 : 0));
      },
      onDrop: (event) => drop(event, card.column_id),
      onDragEnd: endDrag,
    }),
    [board, dragDisabled, drop, endDrag, hover, inFlightCardIds],
  );

  const getColumnDropProps = useCallback(
    (columnId: string): ColumnDropProps => ({
      onDragOver: (event) => {
        if (dragDisabled) return;
        event.preventDefault();
        // Between cards, in the header or in empty space: count the cards above the pointer.
        const above = Array.from(event.currentTarget.querySelectorAll("[data-card-id]"))
          .filter((element) => element.getAttribute("data-card-id") !== dragged.current)
          .filter((element) => isBelowMiddle(element, event.clientY)).length;
        hover(columnId, above);
      },
      onDrop: (event) => drop(event, columnId),
    }),
    [dragDisabled, drop, hover],
  );

  return {
    draggingCardId,
    dragOverColumnId,
    inFlightCardIds,
    getCardDragProps,
    getColumnDropProps,
    moveCard,
  };
}
