"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useApiClient } from "./useApiClient";
import { useErrorHandler } from "./useErrorHandler";
import { SEARCH_DEBOUNCE_MS } from "../lib/constants";
import type { CardWithBoard } from "../types/api";

/**
 * Board card search (design §8.10, FE-027 to FE-029). Debounced R16 request, the previous
 * request aborted, and a request counter so a late response is never applied. The server
 * does the matching: the result is only the set of matching card ids.
 */

export interface SearchResult {
  /** The trimmed term these ids answer. */
  term: string;
  cardIds: ReadonlySet<string>;
}

export interface UseCardSearchResult {
  query: string;
  setQuery: (query: string) => void;
  /** True while the input holds a non-blank term. */
  isActive: boolean;
  /** Null means "show the whole board": no search, or no answer yet. */
  result: SearchResult | null;
}

export function useCardSearch(boardId: string): UseCardSearchResult {
  const api = useApiClient();
  const handleError = useErrorHandler();
  const [query, setQueryState] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const latest = useRef(0);
  const inFlight = useRef<AbortController | null>(null);
  const term = query.trim();

  /** Abort the running request and make sure its late answer is ignored. */
  const cancel = useCallback((): void => {
    latest.current += 1;
    inFlight.current?.abort();
    inFlight.current = null;
  }, []);

  const setQuery = useCallback(
    (next: string): void => {
      setQueryState(next);
      if (next.trim() === "") {
        // Blank input restores the whole board at once and sends nothing.
        cancel();
        setResult(null);
      }
    },
    [cancel],
  );

  useEffect(() => {
    if (term === "") return;
    const timer = setTimeout(async () => {
      cancel();
      const request = latest.current;
      const controller = new AbortController();
      inFlight.current = controller;
      const parameters = new URLSearchParams({ board_id: boardId, search: term });
      try {
        const cards = await api.get<CardWithBoard[]>(`/cards?${parameters}`, { signal: controller.signal });
        if (request === latest.current) {
          setResult({ term, cardIds: new Set(cards.map((card) => card.id)) });
        }
      } catch (error) {
        if (request === latest.current) handleError(error);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [term, boardId, api, handleError, cancel]);

  useEffect(() => cancel, [cancel]);

  return { query, setQuery, isActive: term !== "", result };
}
