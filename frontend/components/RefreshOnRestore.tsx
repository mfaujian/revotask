"use client";

/*
 * Back and Forward reuse the server render that the browser cached for a page (the Next.js
 * client cache), even after the user changed that data. Each server render carries a new
 * snapshot id. Mounting an id a second time means the page was restored from the cache, so
 * it is fetched again. Renders nothing.
 */
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/** Snapshot ids already mounted in this browser tab. A full page load starts empty. */
const shownSnapshots = new Set<string>();

export interface RefreshOnRestoreProps {
  snapshotId: string;
}

export default function RefreshOnRestore({ snapshotId }: RefreshOnRestoreProps) {
  const router = useRouter();
  /** Guards the repeated effect of one mount, for example in Strict Mode. */
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (handled.current === snapshotId) return;
    handled.current = snapshotId;
    if (shownSnapshots.has(snapshotId)) router.refresh();
    else shownSnapshots.add(snapshotId);
  }, [snapshotId, router]);

  return null;
}
