/** Identifies one server render of a page, for components/RefreshOnRestore.tsx. */
export function createSnapshotId(): string {
  return crypto.randomUUID();
}
