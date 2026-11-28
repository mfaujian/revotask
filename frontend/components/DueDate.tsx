"use client";

import { useSyncExternalStore } from "react";

/**
 * The one due-date display (FE-042, AC-FR-FE-021.2), used by Board Detail and My Tasks.
 * `due_date` is a UTC instant in ISO 8601 with an offset or Z (design §6.5, §7.4).
 *
 * The server does not know the viewer's time zone. The server render and the hydration
 * render therefore show the same labelled UTC text, and React then renders again with
 * the browser's own time zone and locale. No hydration mismatch is suppressed.
 */

/** Not part of the API contract. Guards a bare calendar date against a time zone shift. */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export interface DueDateFormat {
  /** IANA time zone. Omit for the runtime's local zone. */
  timeZone?: string;
  /** BCP 47 locale. Omit for the runtime's locale. */
  locale?: string;
}

export function formatDueDate(value: string, { timeZone, locale }: DueDateFormat = {}): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  if (DATE_ONLY.test(value)) {
    // A calendar date is parsed as UTC midnight, so it must be formatted in UTC.
    return date.toLocaleDateString(locale, { timeZone: "UTC", dateStyle: "medium" });
  }
  return date.toLocaleString(locale, { timeZone, dateStyle: "medium", timeStyle: "short" });
}

function serverText(value: string): string {
  const text = formatDueDate(value, { timeZone: "UTC", locale: "en-US" });
  return DATE_ONLY.test(value) ? text : `${text} UTC`;
}

const subscribe = (): (() => void) => () => {};

export interface DueDateProps {
  value: string;
}

export default function DueDate({ value }: DueDateProps) {
  // False on the server and during hydration, true afterwards.
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  return <time dateTime={value}>{inBrowser ? formatDueDate(value) : serverText(value)}</time>;
}
