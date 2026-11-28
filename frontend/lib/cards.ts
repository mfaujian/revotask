/** Read-only card indicators computed from API fields (FE-042). */

/** True when the due instant is before the current UTC time. */
export function isOverdue(dueDate: string | null): boolean {
  if (dueDate === null) return false;
  const due = Date.parse(dueDate);
  return !Number.isNaN(due) && due < Date.now();
}
