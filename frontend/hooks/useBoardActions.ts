"use client";

import { useCallback, useMemo } from "react";
import type { Dispatch, SetStateAction } from "react";
import { useApiClient } from "./useApiClient";
import { useErrorHandler } from "./useErrorHandler";
import { isApiError } from "../lib/errors";
import type {
  Analytics,
  BoardDetail,
  BoardMember,
  Card,
  Column,
  Comment,
  DeleteResult,
  Priority,
} from "../types/api";

/**
 * Board mutations that wait for the server (design §8.6, FE-007, FE-039).
 * Created items come from the server response, never from an optimistic guess.
 * Failures go to useErrorHandler and the hook resolves to null.
 * T-WEB-06: create column (R08) and card (R12). T-WEB-09: update and delete card (R13,
 * R14) and the comment calls (R17 to R19). T-WEB-11: column order (R11), column and board
 * deletion (R10, R07) and analytics (R23).
 */

export interface CreateCardInput {
  title: string;
  priority: Priority;
  /** ISO 8601 string with an offset. Omitted when the card has no due date. */
  due_date?: string;
}

/** Fields of R13. `assignee_id: null` clears the assignment. */
export interface UpdateCardInput {
  title?: string;
  description?: string | null;
  priority?: Priority;
  due_date?: string | null;
  assignee_id?: string | null;
  assignee_email?: string;
}

/** "no-access" means the viewer lost access to the board (R05 answered 403 or 404). */
export type ReloadResult = "ok" | "no-access" | "failed";

export interface BoardActions {
  updateCard: (cardId: string, input: UpdateCardInput) => Promise<Card | null>;
  deleteCard: (cardId: string) => Promise<boolean>;
  /** Replace the board with the server's current state (R05). */
  reloadBoard: () => Promise<ReloadResult>;
  /**
   * Clear every active assignment of a member, one R13 per card in sequence. Stops at the
   * first failure. The caller reloads the board either way.
   */
  removeMember: (member: BoardMember, cardIds: string[]) => Promise<boolean>;
  /** R11 with the complete new order. Shows the server's order; a 409 reloads the board. */
  reorderColumns: (columnIds: string[]) => Promise<boolean>;
  deleteColumn: (columnId: string) => Promise<boolean>;
  deleteBoard: () => Promise<boolean>;
  loadAnalytics: (signal: AbortSignal) => Promise<Analytics | null>;
  listComments: (cardId: string, signal: AbortSignal) => Promise<Comment[] | null>;
  createComment: (cardId: string, content: string) => Promise<Comment | null>;
  updateComment: (commentId: string, content: string) => Promise<Comment | null>;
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

  const updateCard = useCallback(
    async (cardId: string, input: UpdateCardInput): Promise<Card | null> => {
      try {
        const card = await api.patch<Card>(`/cards/${cardId}`, input);
        setBoard((board) => ({
          ...board,
          columns: board.columns.map((column) => ({
            ...column,
            cards: column.cards.map((item) => (item.id === card.id ? card : item)),
          })),
        }));
        return card;
      } catch (error) {
        handleError(error);
        return null;
      }
    },
    [api, handleError, setBoard],
  );

  const deleteCard = useCallback(
    async (cardId: string): Promise<boolean> => {
      try {
        await api.delete<DeleteResult>(`/cards/${cardId}`);
        setBoard((board) => ({
          ...board,
          columns: board.columns.map((column) => ({
            ...column,
            cards: column.cards.filter((item) => item.id !== cardId),
          })),
        }));
        return true;
      } catch (error) {
        handleError(error);
        return false;
      }
    },
    [api, handleError, setBoard],
  );

  const reloadBoard = useCallback(async (): Promise<ReloadResult> => {
    try {
      setBoard(await api.get<BoardDetail>(`/boards/${boardId}`));
      return "ok";
    } catch (error) {
      if (isApiError(error) && (error.statusCode === 403 || error.statusCode === 404)) {
        return "no-access";
      }
      handleError(error);
      return "failed";
    }
  }, [api, boardId, handleError, setBoard]);

  const removeMember = useCallback(
    async (member: BoardMember, cardIds: string[]): Promise<boolean> => {
      for (const cardId of cardIds) {
        if ((await updateCard(cardId, { assignee_id: null })) === null) return false;
      }
      return true;
    },
    [updateCard],
  );

  const reorderColumns = useCallback(
    async (columnIds: string[]): Promise<boolean> => {
      try {
        const columns = await api.patch<Column[]>(`/boards/${boardId}/columns/reorder`, {
          column_ids: columnIds,
        });
        const orders = new Map(columns.map((column) => [column.id, column.order]));
        setBoard((board) => ({
          ...board,
          columns: board.columns.map((column) => ({ ...column, order: orders.get(column.id) ?? column.order })),
        }));
        return true;
      } catch (error) {
        handleError(error);
        // The list was out of date: show the current columns.
        if (isApiError(error) && error.statusCode === 409) await reloadBoard();
        return false;
      }
    },
    [api, boardId, handleError, reloadBoard, setBoard],
  );

  const deleteColumn = useCallback(
    async (columnId: string): Promise<boolean> => {
      try {
        await api.delete<DeleteResult>(`/columns/${columnId}`);
        setBoard((board) => ({ ...board, columns: board.columns.filter((item) => item.id !== columnId) }));
        return true;
      } catch (error) {
        handleError(error);
        return false;
      }
    },
    [api, handleError, setBoard],
  );

  const deleteBoard = useCallback(async (): Promise<boolean> => {
    try {
      await api.delete<DeleteResult>(`/boards/${boardId}`);
      return true;
    } catch (error) {
      handleError(error);
      return false;
    }
  }, [api, boardId, handleError]);

  const loadAnalytics = useCallback(
    async (signal: AbortSignal): Promise<Analytics | null> => {
      try {
        return await api.get<Analytics>(`/boards/${boardId}/analytics`, { signal });
      } catch (error) {
        handleError(error);
        return null;
      }
    },
    [api, boardId, handleError],
  );

  const listComments = useCallback(
    async (cardId: string, signal: AbortSignal): Promise<Comment[] | null> => {
      try {
        return await api.get<Comment[]>(`/cards/${cardId}/comments`, { signal });
      } catch (error) {
        handleError(error);
        return null;
      }
    },
    [api, handleError],
  );

  const createComment = useCallback(
    async (cardId: string, content: string): Promise<Comment | null> => {
      try {
        return await api.post<Comment>(`/cards/${cardId}/comments`, { content });
      } catch (error) {
        handleError(error);
        return null;
      }
    },
    [api, handleError],
  );

  const updateComment = useCallback(
    async (commentId: string, content: string): Promise<Comment | null> => {
      try {
        return await api.patch<Comment>(`/comments/${commentId}`, { content });
      } catch (error) {
        handleError(error);
        return null;
      }
    },
    [api, handleError],
  );

  return useMemo(
    () => ({
      createColumn,
      createCard,
      updateCard,
      deleteCard,
      reloadBoard,
      removeMember,
      reorderColumns,
      deleteColumn,
      deleteBoard,
      loadAnalytics,
      listComments,
      createComment,
      updateComment,
    }),
    [
      createColumn,
      createCard,
      updateCard,
      deleteCard,
      reloadBoard,
      removeMember,
      reorderColumns,
      deleteColumn,
      deleteBoard,
      loadAnalytics,
      listComments,
      createComment,
      updateComment,
    ],
  );
}
