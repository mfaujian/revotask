"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import BaseBadge from "./shared/BaseBadge";
import BaseButton from "./shared/BaseButton";
import { useNotifications } from "../hooks/useNotifications";
import type { Notification } from "../types/api";

/**
 * Bell with the server's unread count and a non-modal disclosure panel (design §8.13,
 * FE-031, FE-032). AppHeader mounts it only for a signed-in user, so polling starts at
 * login and stops at logout.
 */

const BADGE_CAP = 9;

export default function NotificationBell() {
  const router = useRouter();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const { notifications, unreadCount, markAsRead } = useNotifications();

  function select(notification: Notification): void {
    void markAsRead(notification.id);
    setOpen(false);
    router.push(`/boards/${notification.board_id}`);
  }

  return (
    <div className="sm:relative">
      <BaseButton
        variant="secondary"
        aria-label={unreadCount === null ? "Notifications" : `Notifications, ${unreadCount} unread`}
        title="Notifications"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <svg
          data-testid="notification-bell-icon"
          aria-hidden="true"
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unreadCount ? (
          <BaseBadge variant="danger">{unreadCount > BADGE_CAP ? `${BADGE_CAP}+` : unreadCount}</BaseBadge>
        ) : null}
      </BaseButton>
      {open ? (
        <div
          id={panelId}
          role="region"
          aria-label="Notification list"
          aria-live="polite"
          className="fixed inset-x-4 z-40 mt-2 max-h-96 overflow-y-auto rounded-md border border-slate-300 bg-white p-2 shadow-lg sm:absolute sm:left-auto sm:right-0 sm:w-80"
        >
          {notifications === null ? (
            <p className="p-2 text-sm text-slate-700">Notifications have not loaded yet.</p>
          ) : notifications.length === 0 ? (
            <p className="p-2 text-sm text-slate-700">No notifications</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <BaseButton
                    variant="secondary"
                    className="w-full flex-wrap !justify-start text-left"
                    onClick={() => select(notification)}
                  >
                    <span className="break-words">{notification.message}</span>
                    {notification.is_read ? null : <BaseBadge variant="info">Unread</BaseBadge>}
                  </BaseButton>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
