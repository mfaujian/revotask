"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useApiClient } from "./useApiClient";
import { useErrorHandler } from "./useErrorHandler";
import { NOTIFICATION_PAGE_SIZE, NOTIFICATION_POLL_MS } from "../lib/constants";
import type { Notification, NotificationPage } from "../types/api";

/**
 * The one owner of notification state (design §8.13, FE-030 to FE-032). Polls R21 on mount
 * and every NOTIFICATION_POLL_MS while a session exists. `unreadCount` is always the server's
 * `unread_count`, never a count of the loaded items. The client creates no notification (FE-033).
 */

export interface UseNotificationsResult {
  /** The first page, newest first. Null until the first poll succeeds. */
  notifications: Notification[] | null;
  /** The server's count of all unread notifications. Null until the first poll succeeds. */
  unreadCount: number | null;
  /** Optimistic R22. Restores the item and the count if the request fails. */
  markAsRead: (id: string) => Promise<void>;
}

const LIST_PATH = `/notifications?page=1&per_page=${NOTIFICATION_PAGE_SIZE}`;

function withReadState(page: NotificationPage, id: string, isRead: boolean): NotificationPage {
  return {
    ...page,
    items: page.items.map((item) => (item.id === id ? { ...item, is_read: isRead } : item)),
    unread_count: Math.max(0, page.unread_count + (isRead ? -1 : 1)),
  };
}

export function useNotifications(): UseNotificationsResult {
  const { token } = useAuth();
  const api = useApiClient();
  const handleError = useErrorHandler();
  const [page, setPage] = useState<NotificationPage | null>(null);
  /** Increases with every applied poll, so a late rollback cannot overwrite newer server values. */
  const generation = useRef(0);
  const pendingReads = useRef(new Set<AbortController>());

  useEffect(() => {
    if (!token) {
      return;
    }
    let inFlight: AbortController | null = null;
    // One report per run of failures, so repeated failed polls never stack toasts.
    let failureReported = false;

    async function poll(): Promise<void> {
      if (inFlight) {
        return;
      }
      const controller = new AbortController();
      inFlight = controller;
      try {
        const next = await api.get<NotificationPage>(LIST_PATH, { signal: controller.signal });
        if (!controller.signal.aborted) {
          failureReported = false;
          generation.current += 1;
          setPage(next);
        }
      } catch (error) {
        // The last known list and count stay as they are.
        if (!controller.signal.aborted && !failureReported) {
          failureReported = true;
          handleError(error);
        }
      } finally {
        if (inFlight === controller) {
          inFlight = null;
        }
      }
    }

    void poll();
    const timer = setInterval(() => void poll(), NOTIFICATION_POLL_MS);
    const reads = pendingReads.current;

    return () => {
      clearInterval(timer);
      inFlight?.abort();
      reads.forEach((controller) => controller.abort());
      reads.clear();
    };
  }, [token, api, handleError]);

  const markAsRead = useCallback(
    async (id: string): Promise<void> => {
      if (!page?.items.some((item) => item.id === id && !item.is_read)) {
        return;
      }
      const startedAt = generation.current;
      const controller = new AbortController();
      pendingReads.current.add(controller);
      setPage((current) => (current ? withReadState(current, id, true) : current));
      try {
        await api.patch<Notification>(`/notifications/${id}/read`, undefined, {
          signal: controller.signal,
        });
      } catch (error) {
        if (!controller.signal.aborted && generation.current === startedAt) {
          setPage((current) => (current ? withReadState(current, id, false) : current));
        }
        handleError(error);
      } finally {
        pendingReads.current.delete(controller);
      }
    },
    [page, api, handleError],
  );

  return {
    notifications: page?.items ?? null,
    unreadCount: page?.unread_count ?? null,
    markAsRead,
  };
}
