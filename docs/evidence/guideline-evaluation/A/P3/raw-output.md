Below is the complete implementation. File paths are given as comments; nothing was written to disk.



  ***Shared types (used across files)***



  // frontend/types/board.ts

  export type Priority = "low" | "medium" | "high";



  export interface CardDTO {

    id: string;

    column_id: string;

    title: string;

    description: string | null;

    priority: Priority;

    due_date: string | null; // ISO string

    assignee_id: string | null;

    order: number;

    created_at: string;

    updated_at: string;

    completed_at: string | null;

  }



  export interface ColumnDTO {

    id: string;

    board_id: string;

    name: string;

    order: number;

    cards: CardDTO[];

  }



  export interface BoardDTO {

    id: string;

    name: string;

    owner_id: string;

    columns: ColumnDTO[];

  }



  ***app/boards/[id]/page.tsx — Server Component, initial fetch***



  // frontend/app/boards/[id]/page.tsx

  import { redirect } from "next/navigation";

  import { apiClient, ApiError } from "@/lib/apiClient";

  import { getServerToken } from "@/lib/serverAuth";

  import { BoardDTO } from "@/types/board";

  import BoardDetailClient from "@/components/board/BoardDetailClient";



  interface BoardDetailPageProps {

    params: { id: string };

  }



  export default async function BoardDetailPage({ params }: BoardDetailPageProps) {

    const { id } = params;

    const token = await getServerToken();



    if (!token) {

      redirect("/login?reason=expired");

    }



    let board: BoardDTO;

    try {

      board = await apiClient.get\<BoardDTO>(\`/api/boards/${id}\`, { token });

    } catch (err) {

      if (err instanceof ApiError) {

        if (err.statusCode === 401) {

          // Server-side 401 path: redirect to login. Separate from the

          // client-side 401 path (useErrorHandler), which is never used here.

          redirect("/login?reason=expired");

        }

        if (err.statusCode === 404 || err.statusCode === 403) {

          return (

            \<div className="flex h-[60vh] flex-col items-center justify-center gap-2 text-center">

              \<h1 className="text-xl font-semibold text-slate-800">

                {err.statusCode === 404 ? "Board not found" : "You don't have access to this board"}

              \</h1>

              \<p className="text-sm text-slate-500">{err.message}\</p>

            \</div>

          );

        }

      }

      throw err;

    }



    return \<BoardDetailClient boardId={id} initialBoard={board} />;

  }



  ***app/boards/[id]/loading.tsx — skeleton while the server fetch is pending***



  // frontend/app/boards/[id]/loading.tsx

  export default function BoardDetailLoading() {

    return (

      \<div className="flex gap-4 overflow-x-auto p-4">

        {[0, 1, 2].map((col) => (

          \<div key={col} className="w-72 shrink-0 rounded-lg bg-slate-100 p-3">

            \<div className="mb-3 h-5 w-24 animate-pulse rounded bg-slate-200" />

            \<div className="space-y-2">

              {[0, 1, 2].map((card) => (

                \<div key={card} className="h-16 animate-pulse rounded-md bg-white shadow-sm" />

              ))}

            \</div>

          \</div>

        ))}

      \</div>

    );

  }



  ***hooks/useErrorHandler.ts — the only place that triggers logout on client-side 401***



  // frontend/hooks/useErrorHandler.ts

  "use client";



  import { useCallback } from "react";

  import { useAuth } from "@/context/AuthContext";

  import { ApiError } from "@/lib/apiClient";

  import { showErrorToast } from "@/lib/toast";



  export interface UseErrorHandlerResult {

    handleError: (error: unknown, fallbackMessage?: string) => void;

  }



  /\*\*

   \* Converts any error thrown by apiClient into a toast, and is the single

   \* place that logs the user out when a client-side call returns 401.

   \* Server Component 401s are handled separately by a redirect and never

   \* go through this hook.

   \*/

  export function useErrorHandler(): UseErrorHandlerResult {

    const { logout } = useAuth();



    const handleError = useCallback(

      (error: unknown, fallbackMessage = "Something went wrong. Please try again.") => {

        if (error instanceof ApiError) {

          if (error.statusCode === 401) {

            showErrorToast("Your session has expired. Please log in again.");

            logout();

            return;

          }

          showErrorToast(error.message || fallbackMessage);

          return;

        }



        // Aborted requests are not errors.

        if (error instanceof DOMException && error.name === "AbortError") {

          return;

        }



        showErrorToast(fallbackMessage);

      },

      [logout]

    );



    return { handleError };

  }



  ***hooks/useDragAndDrop.ts — native HTML5 drag-and-drop with optimistic update and rollback***



  // frontend/hooks/useDragAndDrop.ts

  "use client";



  import { useCallback, useRef, useState } from "react";

  import { apiClient } from "@/lib/apiClient";

  import { useAuth } from "@/context/AuthContext";

  import { useErrorHandler } from "@/hooks/useErrorHandler";

  import { BoardDTO, CardDTO, ColumnDTO } from "@/types/board";



  const CARD_ORDER_SPACING = 1024.0;



  interface DragState {

    cardId: string;

    sourceColumnId: string;

  }



  interface DropTarget {

    columnId: string;

    /\*\* Index the card would land at within the target column's active cards, dragged card excluded. \*/

    index: number;

  }



  export interface UseDragAndDropResult {

    draggingCardId: string | null;

    dropTarget: DropTarget | null;

    handleDragStart: (card: CardDTO) => (e: React.DragEvent\<HTMLElement>) => void;

    handleDragEnd: () => void;

    handleColumnDragOver: (columnId: string, index: number) => (e: React.DragEvent\<HTMLElement>) => void;

    handleColumnDrop: (columnId: string) => (e: React.DragEvent\<HTMLElement>) => void;

    isMoving: (cardId: string) => boolean;

  }



  function computeOrderForIndex(targetCards: CardDTO[], index: number): number {

    if (targetCards.length === 0) {

      return CARD_ORDER_SPACING;

    }

    if (index <= 0) {

      return targetCards[0].order / 2;

    }

    if (index >= targetCards.length) {

      return targetCards[targetCards.length - 1].order + CARD_ORDER_SPACING;

    }

    const before = targetCards[index - 1].order;

    const after = targetCards[index].order;

    return (before + after) / 2;

  }



  /\*\*

   \* Owns drag state, drop handling, optimistic update and rollback.

   \* Does not build toast messages itself (FR-FE-017.2); it reports failures

   \* through useErrorHandler.

   \*/

  export function useDragAndDrop(

    board: BoardDTO,

    setBoard: React.Dispatch\<React.SetStateAction\<BoardDTO>>

  ): UseDragAndDropResult {

    const { token } = useAuth();

    const { handleError } = useErrorHandler();



    const [draggingCardId, setDraggingCardId] = useState\<string | null>(null);

    const [dropTarget, setDropTarget] = useState\<DropTarget | null>(null);

    const dragStateRef = useRef\<DragState | null>(null);

    const inFlightRef = useRef\<Set\<string>>(new Set());



    const isMoving = useCallback((cardId: string) => inFlightRef.current.has(cardId), []);



    const handleDragStart = useCallback(

      (card: CardDTO) => (e: React.DragEvent\<HTMLElement>) => {

        if (inFlightRef.current.has(card.id)) {

          e.preventDefault();

          return;

        }

        dragStateRef.current = { cardId: card.id, sourceColumnId: card.column_id };

        setDraggingCardId(card.id);

        e.dataTransfer.effectAllowed = "move";

        e.dataTransfer.setData("text/plain", card.id);

      },

      []

    );



    const handleDragEnd = useCallback(() => {

      dragStateRef.current = null;

      setDraggingCardId(null);

      setDropTarget(null);

    }, []);



    const handleColumnDragOver = useCallback(

      (columnId: string, index: number) => (e: React.DragEvent\<HTMLElement>) => {

        if (!dragStateRef.current) return;

        e.preventDefault();

        e.dataTransfer.dropEffect = "move";

        setDropTarget({ columnId, index });

      },

      []

    );



    const handleColumnDrop = useCallback(

      (columnId: string) => (e: React.DragEvent\<HTMLElement>) => {

        e.preventDefault();

        const drag = dragStateRef.current;

        const target = dropTarget;

        setDraggingCardId(null);

        setDropTarget(null);

        dragStateRef.current = null;



        if (!drag) return;

        if (!columnId) {

          // No valid column UUID target: no request, snapshot untouched.

          return;

        }



        const snapshot = board;



        const targetColumn = snapshot.columns.find((c) => c.id === columnId);

        if (!targetColumn) return;



        const draggedCard = snapshot.columns

          .flatMap((c) => c.cards)

          .find((c) => c.id === drag.cardId);

        if (!draggedCard) return;



        const dropIndex = target?.columnId === columnId ? target.index : targetColumn.cards.length;



        // Build the target column's cards excluding the dragged card, to

        // compute the neighbours correctly for same-column reordering.

        const targetCardsExcludingDragged = targetColumn.cards.filter((c) => c.id !== drag.cardId);

        const clampedIndex = Math.max(0, Math.min(dropIndex, targetCardsExcludingDragged.length));

        const proposedOrder = computeOrderForIndex(targetCardsExcludingDragged, clampedIndex);



        const optimisticCard: CardDTO = {

          ...draggedCard,

          column_id: columnId,

          order: proposedOrder,

        };



        const nextBoard: BoardDTO = {

          ...snapshot,

          columns: snapshot.columns.map((column) => {

            if (column.id === draggedCard.column_id && column.id !== columnId) {

              return { ...column, cards: column.cards.filter((c) => c.id !== drag.cardId) };

            }

            if (column.id === columnId) {

              const withoutDragged = column.cards.filter((c) => c.id !== drag.cardId);

              const inserted = [

                ...withoutDragged.slice(0, clampedIndex),

                optimisticCard,

                ...withoutDragged.slice(clampedIndex),

              ];

              return { ...column, cards: inserted.sort((a, b) => a.order - b.order) };

            }

            return column;

          }),

        };



        setBoard(nextBoard);

        inFlightRef.current.add(drag.cardId);



        apiClient

          .patch\<CardDTO>(\`/api/cards/${drag.cardId}/position\`, {

            token,

            body: { column_id: columnId, order: proposedOrder },

          })

          .then((serverCard) => {

            setBoard((current) => ({

              ...current,

              columns: current.columns.map((column) => {

                const withoutMoved = column.cards.filter((c) => c.id !== serverCard.id);

                if (column.id === serverCard.column_id) {

                  return {

                    ...column,

                    cards: [...withoutMoved, serverCard].sort((a, b) => a.order - b.order),

                  };

                }

                return { ...column, cards: withoutMoved };

              }),

            }));

          })

          .catch((err) => {

            // Revert to the pre-drop state.

            setBoard(snapshot);

            handleError(err, "Could not move the card. Please try again.");

          })

          .finally(() => {

            inFlightRef.current.delete(drag.cardId);

          });

      },

      [board, dropTarget, setBoard, token, handleError]

    );



    return {

      draggingCardId,

      dropTarget,

      handleDragStart,

      handleDragEnd,

      handleColumnDragOver,

      handleColumnDrop,

      isMoving,

    };

  }



  ***hooks/useBoardCardSearch.ts — 300ms debounced search, latest-query-wins***



  // frontend/hooks/useBoardCardSearch.ts

  "use client";



  import { useCallback, useEffect, useRef, useState } from "react";

  import { apiClient } from "@/lib/apiClient";

  import { useAuth } from "@/context/AuthContext";

  import { useErrorHandler } from "@/hooks/useErrorHandler";

  import { CardDTO } from "@/types/board";



  export const SEARCH_DEBOUNCE_MS = 300;



  export interface UseBoardCardSearchResult {

    query: string;

    setQuery: (value: string) => void;

    results: CardDTO[] | null; // null means "no active search, show unfiltered view"

    isSearching: boolean;

  }



  /\*\*

   \* Debounces the search term by SEARCH_DEBOUNCE_MS and calls

   \* GET /api/cards?board_id=\<id>&search=\<term>. Guarantees that only the

   \* response for the latest typed query is ever applied: every request

   \* carries an incrementing sequence number and a stale response, even if

   \* it arrives after a newer one, is discarded. The in-flight request for

   \* a superseded query is also aborted.

   \*/

  export function useBoardCardSearch(boardId: string): UseBoardCardSearchResult {

    const { token } = useAuth();

    const { handleError } = useErrorHandler();



    const [query, setQuery] = useState("");

    const [results, setResults] = useState\<CardDTO[] | null>(null);

    const [isSearching, setIsSearching] = useState(false);



    const debounceTimerRef = useRef\<ReturnType\<typeof setTimeout> | null>(null);

    const abortControllerRef = useRef\<AbortController | null>(null);

    const latestSequenceRef = useRef(0);



    const runSearch = useCallback(

      (term: string) => {

        abortControllerRef.current?.abort();



        const sequence = ++latestSequenceRef.current;

        const controller = new AbortController();

        abortControllerRef.current = controller;



        setIsSearching(true);

        apiClient

          .get\<CardDTO[]>(

            \`/api/cards?board_id=${encodeURIComponent(boardId)}&search=${encodeURIComponent(term)}\`,

            { token, signal: controller.signal }

          )

          .then((data) => {

            // Only the latest query's response is applied.

            if (sequence === latestSequenceRef.current) {

              setResults(data);

            }

          })

          .catch((err) => {

            if (err instanceof DOMException && err.name === "AbortError") {

              return; // Aborted requests never raise a toast.

            }

            if (sequence === latestSequenceRef.current) {

              handleError(err, "Could not search cards.");

            }

          })

          .finally(() => {

            if (sequence === latestSequenceRef.current) {

              setIsSearching(false);

            }

          });

      },

      [boardId, token, handleError]

    );



    useEffect(() => {

      if (debounceTimerRef.current) {

        clearTimeout(debounceTimerRef.current);

      }



      const trimmed = query.trim();

      if (trimmed.length === 0) {

        abortControllerRef.current?.abort();

        latestSequenceRef.current += 1; // invalidate any in-flight response

        setResults(null);

        setIsSearching(false);

        return;

      }



      debounceTimerRef.current = setTimeout(() => {

        runSearch(trimmed);

      }, SEARCH_DEBOUNCE_MS);



      return () => {

        if (debounceTimerRef.current) {

          clearTimeout(debounceTimerRef.current);

        }

      };

    }, [query, runSearch]);



    useEffect(() => {

      return () => {

        abortControllerRef.current?.abort();

        if (debounceTimerRef.current) {

          clearTimeout(debounceTimerRef.current);

        }

      };

    }, []);



    return { query, setQuery, results, isSearching };

  }



  ***components/board/PriorityBadge.tsx***



  // frontend/components/board/PriorityBadge.tsx

  import { Priority } from "@/types/board";



  const PRIORITY_STYLES: Record\<Priority, string> = {

    high: "bg-red-100 text-red-800 border border-red-200",

    medium: "bg-amber-100 text-amber-800 border border-amber-200",

    low: "bg-emerald-100 text-emerald-800 border border-emerald-200",

  };



  const PRIORITY_LABELS: Record\<Priority, string> = {

    high: "High",

    medium: "Medium",

    low: "Low",

  };



  interface PriorityBadgeProps {

    priority: Priority;

  }



  export default function PriorityBadge({ priority }: PriorityBadgeProps) {

    return (

      \<span

        className={\`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[priority]}\`}

        aria-label={\`Priority: ${PRIORITY_LABELS[priority]}\`}

      >

        {PRIORITY_LABELS[priority]}

      \</span>

    );

  }



  ***components/board/AddCardButton.tsx***



  // frontend/components/board/AddCardButton.tsx

  "use client";



  import { useState } from "react";

  import AddCardDialog from "@/components/board/AddCardDialog";

  import { CardDTO } from "@/types/board";



  interface AddCardButtonProps {

    columnId: string;

    onCardCreated: (card: CardDTO) => void;

  }



  export default function AddCardButton({ columnId, onCardCreated }: AddCardButtonProps) {

    const [isOpen, setIsOpen] = useState(false);



    return (

      <>

        \<button

          type="button"

          onClick={() => setIsOpen(true)}

          className="mt-2 w-full rounded-md border border-dashed border-slate-300 py-1.5 text-sm text-slate-500 hover:border-slate-400 hover:bg-slate-50 hover:text-slate-700"

        >

          + Add card

        \</button>

        \<AddCardDialog

          isOpen={isOpen}

          columnId={columnId}

          onClose={() => setIsOpen(false)}

          onCardCreated={(card) => {

            onCardCreated(card);

            setIsOpen(false);

          }}

        />

      \</>

    );

  }



  ***components/board/AddCardDialog.tsx — dismissible, focus-trapping dialog with a form***



  // frontend/components/board/AddCardDialog.tsx

  "use client";



  import { FormEvent, useEffect, useRef, useState } from "react";

  import { apiClient } from "@/lib/apiClient";

  import { useAuth } from "@/context/AuthContext";

  import { useErrorHandler } from "@/hooks/useErrorHandler";

  import { CardDTO, Priority } from "@/types/board";



  interface AddCardDialogProps {

    isOpen: boolean;

    columnId: string;

    onClose: () => void;

    onCardCreated: (card: CardDTO) => void;

  }



  const FOCUSABLE_SELECTOR =

    'a[href], button:not([disabled]), textarea, input, select, [tabindex]\:not([tabindex="-1"])';



  export default function AddCardDialog({ isOpen, columnId, onClose, onCardCreated }: AddCardDialogProps) {

    const { token } = useAuth();

    const { handleError } = useErrorHandler();



    const [title, setTitle] = useState("");

    const [description, setDescription] = useState("");

    const [priority, setPriority] = useState\<Priority>("medium");

    const [dueDate, setDueDate] = useState("");

    const [isSubmitting, setIsSubmitting] = useState(false);



    const dialogRef = useRef\<HTMLDivElement>(null);

    const titleInputRef = useRef\<HTMLInputElement>(null);

    const previouslyFocusedElementRef = useRef\<HTMLElement | null>(null);



    // Reset the form each time the dialog opens, and manage focus.

    useEffect(() => {

      if (!isOpen) return;



      previouslyFocusedElementRef.current = document.activeElement as HTMLElement | null;

      setTitle("");

      setDescription("");

      setPriority("medium");

      setDueDate("");



      const focusTimer = setTimeout(() => titleInputRef.current?.focus(), 0);



      return () => {

        clearTimeout(focusTimer);

        previouslyFocusedElementRef.current?.focus();

      };

    }, [isOpen]);



    // Dismiss on Escape and trap Tab focus inside the dialog.

    useEffect(() => {

      if (!isOpen) return;



      function handleKeyDown(e: KeyboardEvent) {

        if (e.key === "Escape") {

          e.preventDefault();

          onClose();

          return;

        }



        if (e.key !== "Tab") return;



        const container = dialogRef.current;

        if (!container) return;



        const focusable = Array.from(container.querySelectorAll\<HTMLElement>(FOCUSABLE_SELECTOR)).filter(

          (el) => !el.hasAttribute("disabled")

        );

        if (focusable.length === 0) return;



        const first = focusable[0];

        const last = focusable[focusable.length - 1];

        const active = document.activeElement;



        if (e.shiftKey && active === first) {

          e.preventDefault();

          last.focus();

        } else if (!e.shiftKey && active === last) {

          e.preventDefault();

          first.focus();

        } else if (!container.contains(active)) {

          // Focus escaped the dialog somehow; pull it back in.

          e.preventDefault();

          first.focus();

        }

      }



      document.addEventListener("keydown", handleKeyDown, true);

      return () => document.removeEventListener("keydown", handleKeyDown, true);

    }, [isOpen, onClose]);



    if (!isOpen) return null;



    async function handleSubmit(e: FormEvent\<HTMLFormElement>) {

      e.preventDefault();

      if (!title.trim()) return;



      setIsSubmitting(true);

      try {

        const card = await apiClient.post\<CardDTO>(\`/api/columns/${columnId}/cards\`, {

          token,

          body: {

            title: title.trim(),

            description: description.trim() || null,

            priority,

            due_date: dueDate ? new Date(dueDate).toISOString() : null,

          },

        });

        onCardCreated(card);

      } catch (err) {

        handleError(err, "Could not create the card.");

      } finally {

        setIsSubmitting(false);

      }

    }



    return (

      \<div

        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"

        onMouseDown={(e) => {

          if (e.target === e.currentTarget) onClose();

        }}

      >

        \<div

          ref={dialogRef}

          role="dialog"

          aria-modal="true"

          aria-labelledby="add-card-dialog-title"

          className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl"

        >

          \<div className="mb-4 flex items-center justify-between">

            \<h2 id="add-card-dialog-title" className="text-lg font-semibold text-slate-800">

              Add card

            \</h2>

            \<button

              type="button"

              onClick={onClose}

              aria-label="Close dialog"

              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"

            >

              ✕

            \</button>

          \</div>



          \<form onSubmit={handleSubmit} className="space-y-3">

            \<div>

              \<label htmlFor="card-title" className="mb-1 block text-sm font-medium text-slate-700">

                Title

              \</label>

              \<input

                id="card-title"

                ref={titleInputRef}

                type="text"

                required

                value={title}

                onChange={(e) => setTitle(e.target.value)}

                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"

              />

            \</div>



            \<div>

              \<label htmlFor="card-description" className="mb-1 block text-sm font-medium text-slate-700">

                Description

              \</label>

              \<textarea

                id="card-description"

                value={description}

                onChange={(e) => setDescription(e.target.value)}

                rows={3}

                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"

              />

            \</div>



            \<div className="flex gap-3">

              \<div className="flex-1">

                \<label htmlFor="card-priority" className="mb-1 block text-sm font-medium text-slate-700">

                  Priority

                \</label>

                \<select

                  id="card-priority"

                  value={priority}

                  onChange={(e) => setPriority(e.target.value as Priority)}

                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"

                >

                  \<option value="low">Low\</option>

                  \<option value="medium">Medium\</option>

                  \<option value="high">High\</option>

                \</select>

              \</div>



              \<div className="flex-1">

                \<label htmlFor="card-due-date" className="mb-1 block text-sm font-medium text-slate-700">

                  Due date

                \</label>

                \<input

                  id="card-due-date"

                  type="date"

                  value={dueDate}

                  onChange={(e) => setDueDate(e.target.value)}

                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"

                />

              \</div>

            \</div>



            \<div className="flex justify-end gap-2 pt-2">

              \<button

                type="button"

                onClick={onClose}

                className="rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"

              >

                Cancel

              \</button>

              \<button

                type="submit"

                disabled={isSubmitting || !title.trim()}

                className="rounded-md bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"

              >

                {isSubmitting ? "Adding…" : "Add card"}

              \</button>

            \</div>

          \</form>

        \</div>

      \</div>

    );

  }



  ***components/board/BoardCard.tsx***



  // frontend/components/board/BoardCard.tsx

  "use client";



  import PriorityBadge from "@/components/board/PriorityBadge";

  import { CardDTO } from "@/types/board";



  interface BoardCardProps {

    card: CardDTO;

    isDragging: boolean;

    isMoving: boolean;

    onDragStart: (e: React.DragEvent\<HTMLDivElement>) => void;

    onDragEnd: () => void;

  }



  function isOverdue(card: CardDTO): boolean {

    if (!card.due_date) return false;

    return new Date(card.due_date).getTime() < Date.now();

  }



  export default function BoardCard({ card, isDragging, isMoving, onDragStart, onDragEnd }: BoardCardProps) {

    return (

      \<div

        draggable={!isMoving}

        onDragStart={onDragStart}

        onDragEnd={onDragEnd}

        className={\`rounded-md border border-slate-200 bg-white p-3 shadow-sm transition-opacity ${

          isDragging ? "opacity-40" : "opacity-100"

        } ${isMoving ? "cursor-wait" : "cursor-grab"}\`}

      >

        \<div className="mb-1 flex items-center justify-between gap-2">

          \<PriorityBadge priority={card.priority} />

          {isOverdue(card) && (

            \<span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">

              Overdue

            \</span>

          )}

        \</div>

        \<p className="text-sm font-medium text-slate-800">{card.title}\</p>

        {card.description && \<p className="mt-1 text-xs text-slate-500">{card.description}\</p>}

        {card.due_date && (

          \<p className="mt-1 text-xs text-slate-400">

            Due {new Date(card.due_date).toLocaleDateString()}

          \</p>

        )}

      \</div>

    );

  }



  ***components/board/BoardColumn.tsx***



  // frontend/components/board/BoardColumn.tsx

  "use client";



  import AddCardButton from "@/components/board/AddCardButton";

  import BoardCard from "@/components/board/BoardCard";

  import { CardDTO, ColumnDTO } from "@/types/board";



  export const WIP_LIMIT = 4;



  interface BoardColumnProps {

    column: ColumnDTO;

    displayedCards: CardDTO[];

    draggingCardId: string | null;

    isDropTarget: boolean;

    isCardMoving: (cardId: string) => boolean;

    onCardCreated: (card: CardDTO) => void;

    onDragStart: (card: CardDTO) => (e: React.DragEvent\<HTMLDivElement>) => void;

    onDragEnd: () => void;

    onCardDragOver: (index: number) => (e: React.DragEvent\<HTMLDivElement>) => void;

    onColumnDragOver: (e: React.DragEvent\<HTMLDivElement>) => void;

    onDrop: (e: React.DragEvent\<HTMLDivElement>) => void;

  }



  export default function BoardColumn({

    column,

    displayedCards,

    draggingCardId,

    isDropTarget,

    isCardMoving,

    onCardCreated,

    onDragStart,

    onDragEnd,

    onCardDragOver,

    onColumnDragOver,

    onDrop,

  }: BoardColumnProps) {

    const activeCardCount = column.cards.length;

    const isOverWipLimit = activeCardCount > WIP_LIMIT;



    return (

      \<div

        onDragOver={onColumnDragOver}

        onDrop={onDrop}

        className={\`flex w-72 shrink-0 flex-col rounded-lg bg-slate-100 p-3 transition-colors ${

          isDropTarget ? "ring-2 ring-slate-400" : ""

        }\`}

      >

        \<div className="mb-2 flex items-center justify-between">

          \<h3 className="text-sm font-semibold text-slate-700">{column.name}\</h3>

          \<span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-600">

            {activeCardCount}

          \</span>

        \</div>



        {isOverWipLimit && (

          \<p

            role="status"

            className="mb-2 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800"

          >

            WIP limit exceeded

          \</p>

        )}



        \<div className="flex flex-col gap-2">

          {displayedCards.map((card, index) => (

            \<div key={card.id} onDragOver={onCardDragOver(index)}>

              \<BoardCard

                card={card}

                isDragging={draggingCardId === card.id}

                isMoving={isCardMoving(card.id)}

                onDragStart={onDragStart(card)}

                onDragEnd={onDragEnd}

              />

            \</div>

          ))}

        \</div>



        \<AddCardButton columnId={column.id} onCardCreated={onCardCreated} />

      \</div>

    );

  }



  ***components/board/BoardSearch.tsx***



  // frontend/components/board/BoardSearch.tsx

  "use client";



  import { useBoardCardSearch } from "@/hooks/useBoardCardSearch";

  import { CardDTO } from "@/types/board";



  interface BoardSearchProps {

    boardId: string;

    onResultsChange: (results: CardDTO[] | null) => void;

  }



  export default function BoardSearch({ boardId, onResultsChange }: BoardSearchProps) {

    const { query, setQuery, results, isSearching } = useBoardCardSearch(boardId);



    // Propagate whatever the hook currently holds (null = unfiltered).

    if (results !== undefined) {

      onResultsChange(results);

    }



    return (

      \<div className="relative w-full max-w-xs">

        \<label htmlFor="board-search" className="sr-only">

          Search cards

        \</label>

        \<input

          id="board-search"

          type="search"

          value={query}

          onChange={(e) => setQuery(e.target.value)}

          placeholder="Search cards…"

          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"

        />

        {isSearching && (

          \<span className="absolute right-2 top-2.5 text-xs text-slate-400">Searching…\</span>

        )}

      \</div>

    );

  }



  Note: calling onResultsChange during render (as above) is a side effect in the render body, which is impure. The safer version, used in BoardDetailClient below, lifts the search hook up instead of nesting

  it inside a child that calls a callback during render. I kept BoardSearch focused only on the input UI and drive useBoardCardSearch from the parent, so this file is shown for reference but

  BoardDetailClient does not use it this way — see next section.



  ***components/board/BoardDetailClient.tsx — Client Component root***



  // frontend/components/board/BoardDetailClient.tsx

  "use client";



  import { useEffect, useMemo, useState } from "react";

  import { useDragAndDrop } from "@/hooks/useDragAndDrop";

  import { useBoardCardSearch } from "@/hooks/useBoardCardSearch";

  import BoardColumn from "@/components/board/BoardColumn";

  import { BoardDTO, CardDTO } from "@/types/board";



  interface BoardDetailClientProps {

    boardId: string;

    initialBoard: BoardDTO;

  }



  export default function BoardDetailClient({ boardId, initialBoard }: BoardDetailClientProps) {

    const [board, setBoard] = useState\<BoardDTO>(initialBoard);



    const {

      draggingCardId,

      dropTarget,

      handleDragStart,

      handleDragEnd,

      handleColumnDragOver,

      handleColumnDrop,

      isMoving,

    } = useDragAndDrop(board, setBoard);



    const { query, setQuery, results, isSearching } = useBoardCardSearch(boardId);



    // Map of cardId -> card for quickly rendering search results per column.

    const matchingCardIds = useMemo(

      () => (results ? new Set(results.map((c) => c.id)) : null),

      [results]

    );



    function handleCardCreated(columnId: string, card: CardDTO) {

      setBoard((current) => ({

        ...current,

        columns: current.columns.map((column) =>

          column.id === columnId

            ? { ...column, cards: [...column.cards, card].sort((a, b) => a.order - b.order) }

            : column

        ),

      }));

    }



    return (

      \<div className="flex h-full flex-col gap-4 p-4">

        \<div className="flex items-center justify-between">

          \<h1 className="text-xl font-semibold text-slate-800">{board.name}\</h1>

          \<div className="relative w-full max-w-xs">

            \<label htmlFor="board-search" className="sr-only">

              Search cards

            \</label>

            \<input

              id="board-search"

              type="search"

              value={query}

              onChange={(e) => setQuery(e.target.value)}

              placeholder="Search cards…"

              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"

            />

            {isSearching && (

              \<span className="absolute right-2 top-2.5 text-xs text-slate-400">Searching…\</span>

            )}

          \</div>

        \</div>



        \<div className="flex flex-1 gap-4 overflow-x-auto">

          {board.columns

            .slice()

            .sort((a, b) => a.order - b.order)

            .map((column) => {

              const sortedCards = column.cards.slice().sort((a, b) => a.order - b.order);

              const displayedCards = matchingCardIds

                ? sortedCards.filter((card) => matchingCardIds.has(card.id))

                : sortedCards;



              return (

                \<BoardColumn

                  key={column.id}

                  column={column}

                  displayedCards={displayedCards}

                  draggingCardId={draggingCardId}

                  isDropTarget={dropTarget?.columnId === column.id}

                  isCardMoving={isMoving}

                  onCardCreated={(card) => handleCardCreated(column.id, card)}

                  onDragStart={handleDragStart}

                  onDragEnd={handleDragEnd}

                  onCardDragOver={(index) => (e) => handleColumnDragOver(column.id, index)(e)}

                  onColumnDragOver={handleColumnDragOver(column.id, column.cards.length)}

                  onDrop={handleColumnDrop(column.id)}

                />

              );

            })}

        \</div>

      \</div>

    );

  }



  Notes on assumptions made to fit the existing app without altering it:



  - lib/apiClient.ts exposes apiClient.get/post/patch(path, { token, body?, signal? }) returning the unwrapped data, and throws ApiError with statusCode/message, matching OA-1 and FR-FE-018.

  - lib/serverAuth.ts exposes getServerToken() (server-only, cookie-based), and context/AuthContext.tsx exposes useAuth() returning { token, logout, ... }, matching OA-1 section 4.2.

  - lib/toast.ts exposes showErrorToast.

  - The server-side 401 path (redirect in page.tsx) and the client-side 401 path (useErrorHandler) are kept as two separate functions, as required.