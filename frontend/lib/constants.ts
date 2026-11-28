/** Frontend constants. Each value is defined once, here (design §8.7). */

import type { Priority } from "../types/api";

/** Priority badge text and BaseBadge variant, the same on Board Detail and My Tasks (FE-016). */
export const PRIORITY_LABELS: Record<Priority, string> = { high: "High", medium: "Medium", low: "Low" };
export const PRIORITY_BADGE_VARIANTS = {
  high: "danger",
  medium: "info",
  low: "neutral",
} as const satisfies Record<Priority, string>;

/** Visual, non-blocking WIP threshold (FE-025). Not stored in the database or returned by the API. */
export const WIP_LIMIT = 4;

/** Card search debounce in milliseconds (FE-027). */
export const SEARCH_DEBOUNCE_MS = 300;

/** Notification polling interval in milliseconds (FE-030). */
export const NOTIFICATION_POLL_MS = 30000;

/** Notifications requested per page (`per_page`). */
export const NOTIFICATION_PAGE_SIZE = 10;

/** Mirrors the backend card spacing. Used only to propose an order value when moving a card. */
export const CARD_ORDER_SPACING = 1024;
