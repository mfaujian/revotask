"use client";

import { useCallback, useMemo } from "react";
import type { Dispatch, SetStateAction } from "react";
import { useApiClient } from "./useApiClient";
import { useErrorHandler } from "./useErrorHandler";
import type { BoardDetail, Card, Column, Priority } from "../types/api";

/**
 * Board mutations that wait for the server (design §8.6, FE-007, FE-039).
 * Created items come from the server response, never from an optimistic guess.
 * Failures go to useErrorHandler and the hook resolves to null.
 * T-WEB-06 covers create column (R08) and create card (R12). Later tasks extend this hook.
 */

export interface CreateCardInput {
  title: string;
  priority: Priority;
  /** ISO 8601 string with an offset. Omitted when the card has no due date. */
  due_date?: string;
}

export interface BoardActions {
  createColumn: (name: string) => Promise<Column | null>;
  createCard: (columnId: string, input: CreateCardInput) => Promise<Card | null>;
}

export function useBoardActions(
  boardId: string,
  setBoard: Dispatch<SetStateAction<BoardDetail>>,
): BoardActions {
  const api = useApiClient();
  const handleError = useErrorHandler();

  const createColumn = useCallback(
    async (name: string): Promise<Column | null> => {
      try {
        const column = await api.post<Column>(`/boards/${boardId}/columns`, { name });
        setBoard((board) => ({ ...board, columns: [...board.columns, { ...column, cards: [] }] }));
        return column;
      } catch (error) {
        handleError(error);
        return null;
      }
    },
    [api, handleError, boardId, setBoard],
  );

  const createCard = useCallback(
    async (columnId: string, input: CreateCardInput): Promise<Card | null> => {
      try {
        const card = await api.post<Card>(`/columns/${columnId}/cards`, input);
        setBoard((board) => ({
          ...board,
          columns: board.columns.map((column) =>
            column.id === columnId ? { ...column, cards: [...column.cards, card] } : column,
          ),
        }));
        return card;
      } catch (error) {
        handleError(error);
        return null;
      }
    },
    [api, handleError, setBoard],
  );

  return useMemo(() => ({ createColumn, createCard }), [createColumn, createCard]);
}
