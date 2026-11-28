 Here is the complete implementation. Where the task says auth pieces (AuthContext/useAuth, the HttpOnly-cookie server helper) already exist, I import them with the contract described in the prompt rather

  than re-implementing them.



  **frontend/types/card.ts**



  export type Priority = "low" | "medium" | "high";



  export interface Card {

    id: string;

    column_id: string;

    title: string;

    description: string | null;

    priority: Priority;

    due_date: string | null; // ISO 8601 with UTC offset, or null

    assignee_id: string | null;

    order: number;

    completed_at: string | null;

    created_at: string;

    updated_at: string;

  }



  export interface CardWithBoard extends Card {

    board_id: string;

    board_name: string;

    column_name: string;

  }



  export interface CardCreateInput {

    title: string;

    description?: string | null;

    priority?: Priority;

    due_date?: string | null;

    assignee_email?: string | null;

  }



  **frontend/types/board.ts**



  import type { Card } from "./card";



  export type BoardRole = "administrator" | "member";



  export interface Board {

    id: string;

    name: string;

    owner_id: string;

    role: BoardRole;

    created_at: string;

    updated_at: string;

  }



  export interface Column {

    id: string;

    board_id: string;

    name: string;

    order: number;

    created_at: string;

    updated_at: string;

  }



  export interface ColumnWithCards extends Column {

    cards: Card[];

  }



  export interface BoardMember {

    id: string;

    name: string;

    email: string;

    role: BoardRole;

    assigned_cards: number;

  }



  export interface BoardDetail extends Board {

    members: BoardMember[];

    columns: ColumnWithCards[];

  }



  **frontend/lib/constants.ts**



  // Mirrors cards/service.py's CARD_ORDER_SPACING so client-proposed order

  // values usually match what the server stores (specs/design.md 4.5).

  export const CARD_ORDER_SPACING = 1024.0;



  // Frontend-only WIP threshold (FE-025). Never persisted, never sent to the API.

  export const WIP_LIMIT = 4;



  // Search debounce (FE-027).

  export const SEARCH_DEBOUNCE_MS = 300;



  export const UUID_V4_RE =

    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;



  **frontend/lib/validators.ts**



  import { UUID_V4_RE } from "./constants";



  export function isUuid(value: unknown): value is string {

    return typeof value === "string" && UUID_V4_RE.test(value);

  }



  export function isPositiveFiniteNumber(value: unknown): value is number {

    return typeof value === "number" && Number.isFinite(value) && value > 0;

  }



  **frontend/lib/apiClient.ts**



  // FE-005: the only module allowed to call fetch() against the Flask API.

  // It does not import AuthContext and does not react to 401 itself (FE-008/FE-019).



  export class ApiError extends Error {

    statusCode: number;



    constructor(statusCode: number, message: string) {

      super(message);

      this.name = "ApiError";

      this.statusCode = statusCode;

    }

  }



  function resolveBaseUrl(): string {

    const isServer = typeof window === "undefined";

    const base = isServer

      ? process.env.API_BASE_URL

      : process.env.NEXT_PUBLIC_API_BASE_URL;



    if (!base) {

      throw new ApiError(

        500,

        isServer

          ? "API_BASE_URL is not configured."

          : "NEXT_PUBLIC_API_BASE_URL is not configured."

      );

    }

    return base.replace(/\\/+$/, "");

  }



  interface RequestOptions {

    token?: string | null;

    signal?: AbortSignal;

  }



  async function request\<T>(

    method: "GET" | "POST" | "PATCH" | "DELETE",

    path: string,

    body?: unknown,

    options: RequestOptions = {}

  ): Promise\<T> {

    const url = \`${resolveBaseUrl()}${path}\`;

    const headers: Record\<string, string> = { Accept: "application/json" };

    if (body !== undefined) headers["Content-Type"] = "application/json";

    if (options.token) headers.Authorization = \`Bearer ${options.token}\`;



    let response: Response;

    try {

      response = await fetch(url, {

        method,

        headers,

        body: body !== undefined ? JSON.stringify(body) : undefined,

        signal: options.signal,

        cache: "no-store",

      });

    } catch (err) {

      if (err instanceof DOMException && err.name === "AbortError") {

        throw err; // let callers distinguish aborts from real failures

      }

      throw new ApiError(0, "Network error. Check your connection and try again.");

    }



    let payload: unknown = null;

    const text = await response.text();

    if (text.length > 0) {

      try {

        payload = JSON.parse(text);

      } catch {

        throw new ApiError(response.status, "Received an invalid response from the server.");

      }

    }



    if (!response.ok) {

      const message =

        payload &&

        typeof payload === "object" &&

        "error" in (payload as Record\<string, unknown>) &&

        typeof (payload as Record\<string, unknown>).error === "string"

          ? ((payload as Record\<string, unknown>).error as string)

          : \`Request failed with status ${response.status}.\`;

      throw new ApiError(response.status, message);

    }



    if (

      payload &&

      typeof payload === "object" &&

      "data" in (payload as Record\<string, unknown>)

    ) {

      return (payload as Record\<string, unknown>).data as T;

    }

    return payload as T;

  }



  export const apiClient = {

    get\<T>(path: string, options?: RequestOptions): Promise\<T> {

      return request\<T>("GET", path, undefined, options);

    },

    post\<T>(path: string, body: unknown, options?: RequestOptions): Promise\<T> {

      return request\<T>("POST", path, body, options);

    },

    patch\<T>(path: string, body: unknown, options?: RequestOptions): Promise\<T> {

      return request\<T>("PATCH", path, body, options);

    },

    delete\<T>(path: string, options?: RequestOptions): Promise\<T> {

      return request\<T>("DELETE", path, undefined, options);

    },

  };



  **frontend/hooks/useErrorHandler.ts**



  "use client";



  import { useCallback } from "react";

  import toast from "react-hot-toast";

  import { ApiError } from "@/lib/apiClient";

  import { useAuth } from "@/context/AuthContext";



  // FE-018/FE-019: the only place a client-side 401 triggers logout.

  export function useErrorHandler(): (error: unknown) => void {

    const { logout } = useAuth();



    return useCallback(

      (error: unknown) => {

        if (error instanceof DOMException && error.name === "AbortError") {

          return; // not a real failure (FE-028)

        }



        if (error instanceof ApiError) {

          if (error.statusCode === 401) {

            toast.error("Your session has expired. Please log in again.");

            logout();

            return;

          }

          toast.error(error.message);

          return;

        }



        toast.error("Something went wrong. Please try again.");

      },

      [logout]

    );

  }



  **frontend/hooks/useCardSearch.ts**



  "use client";



  import { useEffect, useRef, useState } from "react";

  import { apiClient } from "@/lib/apiClient";

  import { SEARCH_DEBOUNCE_MS } from "@/lib/constants";

  import { useAuth } from "@/context/AuthContext";

  import { useErrorHandler } from "@/hooks/useErrorHandler";

  import type { CardWithBoard } from "@/types/card";



  interface UseCardSearchResult {

    query: string;

    setQuery: (value: string) => void;

    results: CardWithBoard[];

    isSearching: boolean;

    isActive: boolean; // true once a non-blank query has been submitted

  }



  export function useCardSearch(boardId: string): UseCardSearchResult {

    const { token } = useAuth();

    const handleError = useErrorHandler();



    const [query, setQuery] = useState("");

    const [results, setResults] = useState\<CardWithBoard[]>([]);

    const [isSearching, setIsSearching] = useState(false);



    const abortRef = useRef\<AbortController | null>(null);

    const requestIdRef = useRef(0);

    const debounceRef = useRef\<ReturnType\<typeof setTimeout> | null>(null);



    const trimmed = query.trim();



    useEffect(() => {

      if (debounceRef.current) clearTimeout(debounceRef.current);



      if (trimmed.length === 0) {

        // Empty/whitespace input restores the unfiltered view (FE-027).

        abortRef.current?.abort();

        setResults([]);

        setIsSearching(false);

        return;

      }



      debounceRef.current = setTimeout(() => {

        abortRef.current?.abort();

        const controller = new AbortController();

        abortRef.current = controller;



        const thisRequestId = ++requestIdRef.current;

        setIsSearching(true);



        apiClient

          .get\<CardWithBoard[]>(

            \`/cards?board_id=${encodeURIComponent(boardId)}&search=${encodeURIComponent(

              trimmed

            )}\`,

            { token, signal: controller.signal }

          )

          .then((cards) => {

            // FE-028: only apply the response if it belongs to the latest request.

            if (thisRequestId === requestIdRef.current) {

              setResults(cards);

              setIsSearching(false);

            }

          })

          .catch((error) => {

            if (error instanceof DOMException && error.name === "AbortError") return;

            if (thisRequestId === requestIdRef.current) {

              setIsSearching(false);

              handleError(error);

            }

          });

      }, SEARCH_DEBOUNCE_MS);



      return () => {

        if (debounceRef.current) clearTimeout(debounceRef.current);

      };

      // eslint-disable-next-line react-hooks/exhaustive-deps -- boardId/token/handleError are stable for the page's lifetime

    }, [trimmed, boardId]);



    useEffect(() => {

      return () => {

        abortRef.current?.abort();

        if (debounceRef.current) clearTimeout(debounceRef.current);

      };

    }, []);



    return { query, setQuery, results, isSearching, isActive: trimmed.length > 0 };

  }



  **frontend/hooks/useDragAndDrop.ts**



  "use client";



  import { useCallback, useRef, useState } from "react";

  import { apiClient } from "@/lib/apiClient";

  import { CARD_ORDER_SPACING } from "@/lib/constants";

  import { isPositiveFiniteNumber, isUuid } from "@/lib/validators";

  import { useAuth } from "@/context/AuthContext";

  import { useErrorHandler } from "@/hooks/useErrorHandler";

  import type { ColumnWithCards } from "@/types/board";

  import type { Card } from "@/types/card";



  interface DragState {

    cardId: string;

    sourceColumnId: string;

  }



  interface HoverTarget {

    columnId: string;

    index: number;

  }



  interface UseDragAndDropResult {

    columns: ColumnWithCards[];

    draggingCardId: string | null;

    hoverTarget: HoverTarget | null;

    inFlightCardIds: ReadonlySet\<string>;

    handleCardDragStart: (card: Card, sourceColumnId: string) => void;

    handleCardDragOver: (columnId: string, index: number) => void;

    handleColumnDragOver: (columnId: string) => void;

    handleDrop: () => void;

    handleDragEnd: () => void;

    moveCard: (cardId: string, targetColumnId: string, targetIndex: number) => void;

    addCardLocally: (columnId: string, card: Card) => void;

  }



  /\*\*

   \* Computes the same order value the backend would compute for inserting a

   \* card at \`index\` among \`siblings\` (cards design.md 4.5, mirrored client-side).

   \* The server remains the authority and may recompute a different value;

   \* the UI reconciles with whatever it returns.

   \*/

  function computeProposedOrder(siblings: Card[], index: number): number {

    const lower = siblings[index - 1];

    const upper = siblings[index];



    if (!lower && !upper) return CARD_ORDER_SPACING;

    if (!lower && upper) return upper.order / 2;

    if (lower && !upper) return lower.order + CARD_ORDER_SPACING;

    return (lower!.order + upper!.order) / 2;

  }



  export function useDragAndDrop(

    initialColumns: ColumnWithCards[],

    boardId: string

  ): UseDragAndDropResult {

    const { token } = useAuth();

    const handleError = useErrorHandler();



    const [columns, setColumns] = useState\<ColumnWithCards[]>(initialColumns);

    const [draggingCardId, setDraggingCardId] = useState\<string | null>(null);

    const [hoverTarget, setHoverTarget] = useState\<HoverTarget | null>(null);

    const [inFlightCardIds, setInFlightCardIds] = useState\<Set\<string>>(new Set());



    const dragStateRef = useRef\<DragState | null>(null);

    const hoverTargetRef = useRef\<HoverTarget | null>(null);



    const handleCardDragStart = useCallback((card: Card, sourceColumnId: string) => {

      dragStateRef.current = { cardId: card.id, sourceColumnId };

      setDraggingCardId(card.id);

    }, []);



    const handleCardDragOver = useCallback((columnId: string, index: number) => {

      const next = { columnId, index };

      hoverTargetRef.current = next;

      setHoverTarget(next);

    }, []);



    const handleColumnDragOver = useCallback(

      (columnId: string) => {

        const column = columns.find((c) => c.id === columnId);

        const next = { columnId, index: column ? column.cards.length : 0 };

        hoverTargetRef.current = next;

        setHoverTarget(next);

      },

      [columns]

    );



    const resetDragState = useCallback(() => {

      dragStateRef.current = null;

      hoverTargetRef.current = null;

      setDraggingCardId(null);

      setHoverTarget(null);

    }, []);



    const moveCard = useCallback(

      (cardId: string, targetColumnId: string, targetIndex: number) => {

        // FE-023: validate before sending anything.

        if (!isUuid(cardId) || !isUuid(targetColumnId)) return;



        // FE-024: ignore further drags/moves of a card already in flight.

        if (inFlightCardIds.has(cardId)) return;



        const snapshot = columns;



        let sourceColumnId: string | null = null;

        for (const column of snapshot) {

          if (column.cards.some((c) => c.id === cardId)) {

            sourceColumnId = column.id;

            break;

          }

        }

        if (!sourceColumnId) return;



        const sourceColumn = snapshot.find((c) => c.id === sourceColumnId)!;

        const targetColumn = snapshot.find((c) => c.id === targetColumnId);

        if (!targetColumn) return;



        const movedCard = sourceColumn.cards.find((c) => c.id === cardId);

        if (!movedCard) return;



        const siblings = targetColumn.cards.filter((c) => c.id !== cardId);

        const clampedIndex = Math.max(0, Math.min(targetIndex, siblings.length));

        const proposedOrder = computeProposedOrder(siblings, clampedIndex);



        if (!isPositiveFiniteNumber(proposedOrder)) return;



        // Optimistic update.

        const optimisticCard: Card = { ...movedCard, column_id: targetColumnId, order: proposedOrder };

        const nextColumns = snapshot.map((column) => {

          if (column.id === sourceColumnId && column.id === targetColumnId) {

            const withoutMoved = column.cards.filter((c) => c.id !== cardId);

            const reinserted = [...withoutMoved];

            reinserted.splice(clampedIndex, 0, optimisticCard);

            return { ...column, cards: reinserted };

          }

          if (column.id === sourceColumnId) {

            return { ...column, cards: column.cards.filter((c) => c.id !== cardId) };

          }

          if (column.id === targetColumnId) {

            const reinserted = [...siblings];

            reinserted.splice(clampedIndex, 0, optimisticCard);

            return { ...column, cards: reinserted };

          }

          return column;

        });



        setColumns(nextColumns);

        setInFlightCardIds((prev) => new Set(prev).add(cardId));



        apiClient

          .patch\<Card>(\`/cards/${cardId}/position\`, { column_id: targetColumnId, order: proposedOrder }, { token })

          .then((serverCard) => {

            setColumns((current) =>

              current.map((column) => {

                if (column.id === serverCard.column_id) {

                  const withoutMoved = column.cards.filter((c) => c.id !== serverCard.id);

                  const withServerCard = [...withoutMoved, serverCard].sort((a, b) => a.order - b.order);

                  return { ...column, cards: withServerCard };

                }

                return { ...column, cards: column.cards.filter((c) => c.id !== serverCard.id) };

              })

            );

          })

          .catch((error) => {

            setColumns(snapshot); // rollback (FE-022)

            handleError(error);

          })

          .finally(() => {

            setInFlightCardIds((prev) => {

              const next = new Set(prev);

              next.delete(cardId);

              return next;

            });

          });

      },

      [columns, inFlightCardIds, token, handleError]

    );



    const handleDrop = useCallback(() => {

      const dragState = dragStateRef.current;

      const target = hoverTargetRef.current;

      if (dragState && target) {

        moveCard(dragState.cardId, target.columnId, target.index);

      }

      resetDragState();

    }, [moveCard, resetDragState]);



    const handleDragEnd = useCallback(() => {

      resetDragState();

    }, [resetDragState]);



    const addCardLocally = useCallback((columnId: string, card: Card) => {

      setColumns((current) =>

        current.map((column) =>

          column.id === columnId ? { ...column, cards: [...column.cards, card] } : column

        )

      );

    }, []);



    // boardId reserved for future per-board invalidation; not currently needed

    // since all state is scoped to this hook instance.

    void boardId;



    return {

      columns,

      draggingCardId,

      hoverTarget,

      inFlightCardIds,

      handleCardDragStart,

      handleCardDragOver,

      handleColumnDragOver,

      handleDrop,

      handleDragEnd,

      moveCard,

      addCardLocally,

    };

  }



  **frontend/components/shared/BaseButton.tsx**



  "use client";



  import { forwardRef } from "react";

  import type { ButtonHTMLAttributes } from "react";



  export type BaseButtonVariant = "primary" | "secondary" | "destructive";



  export interface BaseButtonProps extends ButtonHTMLAttributes\<HTMLButtonElement> {

    variant?: BaseButtonVariant;

    loading?: boolean;

  }



  const VARIANT_CLASSES: Record\<BaseButtonVariant, string> = {

    primary: "bg-blue-600 text-white hover:bg-blue-700 focus-visible:outline-blue-600",

    secondary:

      "bg-white text-gray-900 border border-gray-300 hover:bg-gray-50 focus-visible:outline-gray-400",

    destructive: "bg-red-600 text-white hover:bg-red-700 focus-visible:outline-red-600",

  };



  export const BaseButton = forwardRef\<HTMLButtonElement, BaseButtonProps>(

    ({ variant = "primary", loading = false, disabled, className = "", children, type, ...rest }, ref) => {

      return (

        \<button

          ref={ref}

          type={type ?? "button"}

          disabled={disabled || loading}

          aria-busy={loading || undefined}

          className={[

            "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium",

            "transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",

            "disabled:cursor-not-allowed disabled:opacity-60",

            VARIANT_CLASSES[variant],

            className,

          ].join(" ")}

          {...rest}

        >

          {loading && (

            \<span

              className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"

              aria-hidden="true"

            />

          )}

          {children}

        \</button>

      );

    }

  );



  BaseButton.displayName = "BaseButton";



  **frontend/components/shared/BaseBadge.tsx**



  import type { ReactNode } from "react";



  export type BaseBadgeVariant = "neutral" | "info" | "success" | "warning" | "danger";



  export interface BaseBadgeProps {

    variant?: BaseBadgeVariant;

    children: ReactNode;

    "aria-label"?: string;

    className?: string;

  }



  const VARIANT_CLASSES: Record\<BaseBadgeVariant, string> = {

    neutral: "bg-gray-100 text-gray-800",

    info: "bg-blue-100 text-blue-800",

    success: "bg-green-100 text-green-800",

    warning: "bg-amber-100 text-amber-900",

    danger: "bg-red-100 text-red-800",

  };



  export function BaseBadge({ variant = "neutral", children, className = "", ...rest }: BaseBadgeProps) {

    return (

      \<span

        className={[

          "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",

          VARIANT_CLASSES[variant],

          className,

        ].join(" ")}

        {...rest}

      >

        {children}

      \</span>

    );

  }



  **frontend/components/shared/BaseModal.tsx**



  "use client";



  import { useEffect, useRef, type ReactNode } from "react";



  export type BaseModalPresentation = "overlay" | "page";



  export interface BaseModalProps {

    isOpen: boolean;

    onClose: () => void;

    title: string;

    children: ReactNode;

    presentation?: BaseModalPresentation;

  }



  const FOCUSABLE_SELECTOR =

    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]\:not([tabindex="-1"])';



  export function BaseModal({ isOpen, onClose, title, children, presentation = "overlay" }: BaseModalProps) {

    const containerRef = useRef\<HTMLDivElement>(null);

    const previouslyFocusedRef = useRef\<HTMLElement | null>(null);



    const isOverlay = presentation === "overlay";



    // FE-017: overlay traps focus, closes on Escape, locks scroll, restores focus.

    useEffect(() => {

      if (!isOverlay || !isOpen) return;



      previouslyFocusedRef.current = document.activeElement as HTMLElement | null;



      const originalOverflow = document.body.style.overflow;

      document.body.style.overflow = "hidden";



      const container = containerRef.current;

      const focusables = container

        ? Array.from(container.querySelectorAll\<HTMLElement>(FOCUSABLE_SELECTOR))

        : [];

      (focusables[0] ?? container)?.focus();



      function handleKeyDown(event: KeyboardEvent) {

        if (event.key === "Escape") {

          event.preventDefault();

          onClose();

          return;

        }



        if (event.key === "Tab" && container) {

          const nodes = Array.from(container.querySelectorAll\<HTMLElement>(FOCUSABLE_SELECTOR));

          if (nodes.length === 0) return;

          const first = nodes[0];

          const last = nodes[nodes.length - 1];



          if (event.shiftKey && document.activeElement === first) {

            event.preventDefault();

            last.focus();

          } else if (!event.shiftKey && document.activeElement === last) {

            event.preventDefault();

            first.focus();

          }

        }

      }



      document.addEventListener("keydown", handleKeyDown);

      return () => {

        document.removeEventListener("keydown", handleKeyDown);

        document.body.style.overflow = originalOverflow;

        previouslyFocusedRef.current?.focus();

      };

    }, [isOverlay, isOpen, onClose]);



    if (isOverlay && !isOpen) return null;



    const shell = (

      \<div

        ref={containerRef}

        role={isOverlay ? "dialog" : undefined}

        aria-modal={isOverlay ? true : undefined}

        aria-labelledby="base-modal-title"

        tabIndex={-1}

        className={isOverlay ? "w-full max-w-md rounded-lg bg-white p-6 shadow-xl" : "w-full max-w-md"}

      >

        \<div className="mb-4 flex items-center justify-between">

          \<h2 id="base-modal-title" className="text-lg font-semibold text-gray-900">

            {title}

          \</h2>

          {isOverlay && (

            \<button

              type="button"

              onClick={onClose}

              aria-label="Close dialog"

              className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900 focus-visible:outline focus-visible:outline-2"

            >

              ✕

            \</button>

          )}

        \</div>

        {children}

      \</div>

    );



    if (!isOverlay) {

      return \<div className="flex min-h-screen items-center justify-center px-4 py-10">{shell}\</div>;

    }



    return (

      \<div

        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"

        onMouseDown={(event) => {

          if (event.target === event.currentTarget) onClose();

        }}

      >

        {shell}

      \</div>

    );

  }



  **frontend/components/PriorityBadge.tsx**



  import { BaseBadge } from "@/components/shared/BaseBadge";

  import type { Priority } from "@/types/card";



  const PRIORITY_CONFIG: Record\<Priority, { label: string; variant: "success" | "warning" | "danger" }> = {

    low: { label: "Low", variant: "success" },

    medium: { label: "Medium", variant: "warning" },

    high: { label: "High", variant: "danger" },

  };



  export function PriorityBadge({ priority }: { priority: Priority }) {

    const config = PRIORITY_CONFIG[priority];

    return (

      \<BaseBadge variant={config.variant} aria-label={\`Priority: ${config.label}\`}>

        {config.label}

      \</BaseBadge>

    );

  }



  **frontend/components/AddCardDialog.tsx**



  "use client";



  import { useId, useState, type FormEvent } from "react";

  import { BaseModal } from "@/components/shared/BaseModal";

  import { BaseButton } from "@/components/shared/BaseButton";

  import { apiClient } from "@/lib/apiClient";

  import { useAuth } from "@/context/AuthContext";

  import { useErrorHandler } from "@/hooks/useErrorHandler";

  import type { Card, CardCreateInput, Priority } from "@/types/card";



  interface AddCardDialogProps {

    isOpen: boolean;

    onClose: () => void;

    columnId: string;

    columnName: string;

    onCreated: (card: Card) => void;

  }



  export function AddCardDialog({ isOpen, onClose, columnId, columnName, onCreated }: AddCardDialogProps) {

    const { token } = useAuth();

    const handleError = useErrorHandler();

    const formId = useId();



    const [title, setTitle] = useState("");

    const [description, setDescription] = useState("");

    const [priority, setPriority] = useState\<Priority>("medium");

    const [dueDate, setDueDate] = useState("");

    const [assigneeEmail, setAssigneeEmail] = useState("");

    const [titleError, setTitleError] = useState\<string | null>(null);

    const [isSubmitting, setIsSubmitting] = useState(false);



    function resetForm() {

      setTitle("");

      setDescription("");

      setPriority("medium");

      setDueDate("");

      setAssigneeEmail("");

      setTitleError(null);

    }



    function handleClose() {

      if (isSubmitting) return;

      resetForm();

      onClose();

    }



    async function handleSubmit(event: FormEvent\<HTMLFormElement>) {

      event.preventDefault();



      const trimmedTitle = title.trim();

      if (trimmedTitle.length === 0 || trimmedTitle.length > 200) {

        setTitleError("Title must be between 1 and 200 characters.");

        return;

      }

      setTitleError(null);



      const payload: CardCreateInput = {

        title: trimmedTitle,

        description: description.trim().length > 0 ? description.trim() : null,

        priority,

        due_date: dueDate.length > 0 ? new Date(dueDate).toISOString() : null,

      };

      if (assigneeEmail.trim().length > 0) {

        payload.assignee_email = assigneeEmail.trim().toLowerCase();

      }



      setIsSubmitting(true);

      try {

        const card = await apiClient.post\<Card>(\`/columns/${columnId}/cards\`, payload, { token });

        onCreated(card);

        resetForm();

        onClose();

      } catch (error) {

        handleError(error);

      } finally {

        setIsSubmitting(false);

      }

    }



    return (

      \<BaseModal isOpen={isOpen} onClose={handleClose} title={\`Add card to "${columnName}"\`}>

        \<form onSubmit={handleSubmit} className="space-y-4">

          \<div>

            \<label htmlFor={\`${formId}-title\`} className="block text-sm font-medium text-gray-700">

              Title

            \</label>

            \<input

              id={\`${formId}-title\`}

              type="text"

              value={title}

              onChange={(e) => setTitle(e.target.value)}

              maxLength={200}

              required

              disabled={isSubmitting}

              className="mt-1 block w-full min-h-[44px] rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"

            />

            {titleError && (

              \<p role="alert" className="mt-1 text-sm text-red-600">

                {titleError}

              \</p>

            )}

          \</div>



          \<div>

            \<label htmlFor={\`${formId}-description\`} className="block text-sm font-medium text-gray-700">

              Description

            \</label>

            \<textarea

              id={\`${formId}-description\`}

              value={description}

              onChange={(e) => setDescription(e.target.value)}

              maxLength={5000}

              rows={3}

              disabled={isSubmitting}

              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"

            />

          \</div>



          \<div className="grid grid-cols-2 gap-4">

            \<div>

              \<label htmlFor={\`${formId}-priority\`} className="block text-sm font-medium text-gray-700">

                Priority

              \</label>

              \<select

                id={\`${formId}-priority\`}

                value={priority}

                onChange={(e) => setPriority(e.target.value as Priority)}

                disabled={isSubmitting}

                className="mt-1 block w-full min-h-[44px] rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"

              >

                \<option value="low">Low\</option>

                \<option value="medium">Medium\</option>

                \<option value="high">High\</option>

              \</select>

            \</div>



            \<div>

              \<label htmlFor={\`${formId}-due-date\`} className="block text-sm font-medium text-gray-700">

                Due date

              \</label>

              \<input

                id={\`${formId}-due-date\`}

                type="date"

                value={dueDate}

                onChange={(e) => setDueDate(e.target.value)}

                disabled={isSubmitting}

                className="mt-1 block w-full min-h-[44px] rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"

              />

            \</div>

          \</div>



          \<div>

            \<label htmlFor={\`${formId}-assignee\`} className="block text-sm font-medium text-gray-700">

              Assignee email (optional)

            \</label>

            \<input

              id={\`${formId}-assignee\`}

              type="email"

              value={assigneeEmail}

              onChange={(e) => setAssigneeEmail(e.target.value)}

              autoComplete="off"

              disabled={isSubmitting}

              className="mt-1 block w-full min-h-[44px] rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"

            />

          \</div>



          \<div className="flex justify-end gap-2 pt-2">

            \<BaseButton variant="secondary" onClick={handleClose} disabled={isSubmitting}>

              Cancel

            \</BaseButton>

            \<BaseButton type="submit" variant="primary" loading={isSubmitting}>

              Add card

            \</BaseButton>

          \</div>

        \</form>

      \</BaseModal>

    );

  }



  **frontend/components/CardItem.tsx**



  "use client";



  import { type DragEvent } from "react";

  import { PriorityBadge } from "@/components/PriorityBadge";

  import type { Card } from "@/types/card";

  import type { ColumnWithCards } from "@/types/board";



  interface CardItemProps {

    card: Card;

    columnId: string;

    index: number;

    columns: ColumnWithCards[];

    assigneeName: string | null;

    isDraggingDisabled: boolean;

    onDragStart: (card: Card, columnId: string) => void;

    onDragOverCard: (columnId: string, index: number) => void;

    onDragEnd: () => void;

    onMoveTo: (cardId: string, targetColumnId: string, targetIndex: number) => void;

  }



  export function CardItem({

    card,

    columnId,

    index,

    columns,

    assigneeName,

    isDraggingDisabled,

    onDragStart,

    onDragOverCard,

    onDragEnd,

    onMoveTo,

  }: CardItemProps) {

    function handleDragStart(event: DragEvent\<HTMLDivElement>) {

      event.dataTransfer.effectAllowed = "move";

      onDragStart(card, columnId);

    }



    function handleDragOver(event: DragEvent\<HTMLDivElement>) {

      event.preventDefault();

      onDragOverCard(columnId, index);

    }



    const isOverdue =

      card.due_date !== null && card.completed_at === null && new Date(card.due_date) < new Date();



    return (

      \<div

        draggable={!isDraggingDisabled}

        onDragStart={handleDragStart}

        onDragOver={handleDragOver}

        onDragEnd={onDragEnd}

        className={[

          "rounded-md border border-gray-200 bg-white p-3 shadow-sm",

          isDraggingDisabled ? "opacity-50" : "cursor-grab active:cursor-grabbing",

        ].join(" ")}

      >

        \<div className="mb-2 flex items-start justify-between gap-2">

          \<p className="text-sm font-medium text-gray-900">{card.title}\</p>

          \<PriorityBadge priority={card.priority} />

        \</div>



        {card.description && \<p className="mb-2 text-xs text-gray-600">{card.description}\</p>}



        \<div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">

          {card.due_date && (

            \<span className={isOverdue ? "font-semibold text-red-600" : undefined}>

              Due {new Date(card.due_date).toLocaleDateString()}

            \</span>

          )}

          {assigneeName && \<span>Assigned to {assigneeName}\</span>}

        \</div>



        {/\* FE-026: keyboard-accessible equivalent of a drag move, same API path. \*/}

        \<label className="mt-2 block text-xs text-gray-500">

          Move to

          \<select

            className="mt-1 block w-full min-h-[44px] rounded-md border border-gray-300 px-2 py-1 text-xs"

            value={columnId}

            disabled={isDraggingDisabled}

            onChange={(event) => {

              const targetColumnId = event.target.value;

              if (targetColumnId === columnId) return;

              const targetColumn = columns.find((c) => c.id === targetColumnId);

              const targetIndex = targetColumn ? targetColumn.cards.length : 0;

              onMoveTo(card.id, targetColumnId, targetIndex);

            }}

          >

            {columns.map((column) => (

              \<option key={column.id} value={column.id}>

                {column.name}

              \</option>

            ))}

          \</select>

        \</label>

      \</div>

    );

  }



  **frontend/components/Column.tsx**



  "use client";



  import { useState, type DragEvent } from "react";

  import { BaseButton } from "@/components/shared/BaseButton";

  import { BaseBadge } from "@/components/shared/BaseBadge";

  import { AddCardDialog } from "@/components/AddCardDialog";

  import { CardItem } from "@/components/CardItem";

  import { WIP_LIMIT } from "@/lib/constants";

  import type { Card } from "@/types/card";

  import type { ColumnWithCards } from "@/types/board";



  interface ColumnProps {

    column: ColumnWithCards;

    allColumns: ColumnWithCards[];

    memberNamesById: Map\<string, string>;

    inFlightCardIds: ReadonlySet\<string>;

    isDropTarget: boolean;

    onCardDragStart: (card: Card, columnId: string) => void;

    onCardDragOverCard: (columnId: string, index: number) => void;

    onColumnDragOver: (columnId: string) => void;

    onDrop: () => void;

    onDragEnd: () => void;

    onMoveTo: (cardId: string, targetColumnId: string, targetIndex: number) => void;

    onCardCreated: (columnId: string, card: Card) => void;

  }



  export function Column({

    column,

    allColumns,

    memberNamesById,

    inFlightCardIds,

    isDropTarget,

    onCardDragStart,

    onCardDragOverCard,

    onColumnDragOver,

    onDrop,

    onDragEnd,

    onMoveTo,

    onCardCreated,

  }: ColumnProps) {

    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);



    const activeCount = column.cards.length;

    const isOverWip = activeCount > WIP_LIMIT;



    function handleDragOver(event: DragEvent\<HTMLDivElement>) {

      event.preventDefault();

      onColumnDragOver(column.id);

    }



    function handleDrop(event: DragEvent\<HTMLDivElement>) {

      event.preventDefault();

      onDrop();

    }



    return (

      \<div

        className={[

          "flex w-72 shrink-0 flex-col rounded-lg bg-gray-50 p-3",

          isDropTarget ? "ring-2 ring-blue-400" : "",

        ].join(" ")}

        onDragOver={handleDragOver}

        onDrop={handleDrop}

      >

        \<div className="mb-3 flex items-center justify-between gap-2">

          \<div className="flex items-center gap-2">

            \<h3 className="text-sm font-semibold text-gray-900">{column.name}\</h3>

            \<BaseBadge variant="neutral">{activeCount}\</BaseBadge>

          \</div>

          {isOverWip && (

            \<BaseBadge variant="warning" aria-label={\`WIP limit exceeded: ${activeCount} active cards\`}>

              WIP limit exceeded

            \</BaseBadge>

          )}

        \</div>



        \<div className="flex-1 space-y-2">

          {column.cards.length === 0 ? (

            \<p className="rounded-md border border-dashed border-gray-300 p-3 text-center text-xs text-gray-500">

              No cards yet

            \</p>

          ) : (

            column.cards.map((card, index) => (

              \<CardItem

                key={card.id}

                card={card}

                columnId={column.id}

                index={index}

                columns={allColumns}

                assigneeName={card.assignee_id ? memberNamesById.get(card.assignee_id) ?? null : null}

                isDraggingDisabled={inFlightCardIds.has(card.id)}

                onDragStart={onCardDragStart}

                onDragOverCard={onCardDragOverCard}

                onDragEnd={onDragEnd}

                onMoveTo={onMoveTo}

              />

            ))

          )}

        \</div>



        \<BaseButton

          variant="secondary"

          className="mt-3 w-full"

          onClick={() => setIsAddDialogOpen(true)}

        >

          + Add card

        \</BaseButton>



        \<AddCardDialog

          isOpen={isAddDialogOpen}

          onClose={() => setIsAddDialogOpen(false)}

          columnId={column.id}

          columnName={column.name}

          onCreated={(card) => onCardCreated(column.id, card)}

        />

      \</div>

    );

  }



  **frontend/components/BoardView\.tsx**



  "use client";



  import { useMemo } from "react";

  import { useDragAndDrop } from "@/hooks/useDragAndDrop";

  import { useCardSearch } from "@/hooks/useCardSearch";

  import { Column } from "@/components/Column";

  import { PriorityBadge } from "@/components/PriorityBadge";

  import type { BoardDetail } from "@/types/board";



  interface BoardViewProps {

    board: BoardDetail;

  }



  export function BoardView({ board }: BoardViewProps) {

    const {

      columns,

      hoverTarget,

      inFlightCardIds,

      handleCardDragStart,

      handleCardDragOver,

      handleColumnDragOver,

      handleDrop,

      handleDragEnd,

      moveCard,

      addCardLocally,

    } = useDragAndDrop(board.columns, board.id);



    const { query, setQuery, results, isSearching, isActive } = useCardSearch(board.id);



    const memberNamesById = useMemo(() => {

      const map = new Map\<string, string>();

      for (const member of board.members) map.set(member.id, member.name);

      return map;

    }, [board.members]);



    return (

      \<div className="flex h-full flex-col">

        \<header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

          \<h1 className="text-xl font-bold text-gray-900">{board.name}\</h1>

          \<div className="w-full sm:w-72">

            \<label htmlFor="card-search" className="sr-only">

              Search cards on this board

            \</label>

            \<input

              id="card-search"

              type="search"

              value={query}

              onChange={(e) => setQuery(e.target.value)}

              placeholder="Search cards..."

              className="block w-full min-h-[44px] rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"

            />

          \</div>

        \</header>



        {isActive ? (

          \<section aria-live="polite" className="rounded-lg border border-gray-200 bg-white p-4">

            \<h2 className="mb-3 text-sm font-semibold text-gray-700">

              {isSearching ? "Searching..." : \`Search results (${results.length})\`}

            \</h2>

            {!isSearching && results.length === 0 && (

              \<p className="text-sm text-gray-500">No cards match \&quot;{query.trim()}".\</p>

            )}

            \<ul className="space-y-2">

              {results.map((card) => (

                \<li key={card.id} className="rounded-md border border-gray-200 p-3">

                  \<div className="flex items-start justify-between gap-2">

                    \<div>

                      \<p className="text-sm font-medium text-gray-900">{card.title}\</p>

                      \<p className="text-xs text-gray-500">in {card.column_name}\</p>

                    \</div>

                    \<PriorityBadge priority={card.priority} />

                  \</div>

                \</li>

              ))}

            \</ul>

          \</section>

        ) : (

          \<div className="flex flex-1 gap-4 overflow-x-auto pb-2">

            {columns.map((column) => (

              \<Column

                key={column.id}

                column={column}

                allColumns={columns}

                memberNamesById={memberNamesById}

                inFlightCardIds={inFlightCardIds}

                isDropTarget={hoverTarget?.columnId === column.id}

                onCardDragStart={handleCardDragStart}

                onCardDragOverCard={handleCardDragOver}

                onColumnDragOver={handleColumnDragOver}

                onDrop={handleDrop}

                onDragEnd={handleDragEnd}

                onMoveTo={moveCard}

                onCardCreated={addCardLocally}

              />

            ))}

          \</div>

        )}

      \</div>

    );

  }



  **frontend/app/boards/[id]/page.tsx**



  import { redirect, notFound } from "next/navigation";

  import { apiClient, ApiError } from "@/lib/apiClient";

  import { getServerAuthToken } from "@/lib/session";

  import { BoardView } from "@/components/BoardView";

  import type { BoardDetail } from "@/types/board";



  interface BoardPageProps {

    params: { id: string };

  }



  // FE-010: this Server Component fetches initial board data before the page

  // reaches the browser. BoardView (a Client Component) receives it as props

  // and owns all drag-and-drop/search interactivity from there.

  export default async function BoardPage({ params }: BoardPageProps) {

    const token = await getServerAuthToken();



    if (!token) {

      redirect("/login?reason=expired");

    }



    let board: BoardDetail;

    try {

      board = await apiClient.get\<BoardDetail>(\`/boards/${params.id}\`, { token });

    } catch (error) {

      if (error instanceof ApiError) {

        // Server-side 401 handling is separate from the client path (FE-008).

        if (error.statusCode === 401) {

          redirect("/login?reason=expired");

        }

        if (error.statusCode === 404) {

          notFound();

        }

      }

      throw error;

    }



    return (

      \<main className="flex h-[calc(100vh-4rem)] flex-col p-4">

        \<BoardView board={board} />

      \</main>

    );

  }



  ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────



  Assumptions, since they fall outside the scope of files I was told not to touch:



  - @/context/AuthContext exposes useAuth() returning { user, token: string | null, logout: () => void }, matching OA-1/FE-008 as already implemented.

  - @/lib/session.ts exposes getServerAuthToken(): Promise\<string | null>, the server-only helper described in OA-1 that reads the HttpOnly cookie written by the login Server Action.



  Both are referenced by import only; I did not redefine them, per the instruction that authentication already works this way.



  Mapping to the requirements:

  - Initial data comes from the Server Component page.tsx via GET /api/boards/\<id>, never a client effect (FE-010).

  - Drag-and-drop uses native HTML5 handlers only, with snapshot/optimistic update/rollback in useDragAndDrop, validated UUIDs/positive order before sending PATCH /api/cards/\<card_id>/position

  (FE-021–FE-024), plus a keyboard "Move to" \<select> using the same moveCard path (FE-026).

  - AddCardDialog uses BaseModal's overlay presentation (focus trap, Escape, dismissible, scroll lock) with a controlled form (FE-017, FE-034).

  - PriorityBadge renders priority as a colored BaseBadge, distinct from card body text (FE-016).

  - The WIP indicator is a non-blocking BaseBadge in Column.tsx, computed from loaded active cards, never blocking a drop (FE-025).

  - useCardSearch debounces 300 ms, aborts stale requests, and double-guards with a request counter (FE-027–FE-029).

  - Client-side 401s are funneled through useErrorHandler, which toasts and logs out via AuthContext; the server page redirects on 401 separately (FE-008/FE-019).