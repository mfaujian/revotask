import type { CardWithBoard, Priority } from "../types/api";

/**
 * Next Up selection (design §8.12, OQ-2, FE-043). Pure and derived: nothing is persisted.
 * Ranking: (1) earlier due_date first, cards without one last, (2) higher priority,
 * (3) earlier created_at, (4) smaller id.
 */

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

function time(value: string): number {
  return Date.parse(value);
}

/** Negative when `a` ranks before `b`. */
export function compareNextUp(a: CardWithBoard, b: CardWithBoard): number {
  if (a.due_date !== b.due_date) {
    if (a.due_date === null) return 1;
    if (b.due_date === null) return -1;
    const byDue = time(a.due_date) - time(b.due_date);
    if (byDue !== 0) return byDue;
  }
  const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (byPriority !== 0) return byPriority;
  const byCreated = time(a.created_at) - time(b.created_at);
  if (byCreated !== 0) return byCreated;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

/** A new array of the cards in Next Up ranking order. The input is not changed. */
export function sortByNextUp(cards: readonly CardWithBoard[]): CardWithBoard[] {
  return [...cards].sort(compareNextUp);
}

/** The single spotlight card, or null when no card is eligible (`completed_at` null). */
export function selectNextUp(cards: readonly CardWithBoard[]): CardWithBoard | null {
  const eligible = cards.filter((card) => card.completed_at === null);
  return sortByNextUp(eligible)[0] ?? null;
}
