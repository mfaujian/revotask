"use client";

import ErrorState from "../../../components/ErrorState";

/**
 * Route error boundary for P4 (unexpected server failures). 401, 403 and 404 are handled in page.tsx.
 * `retry` refetches and re-renders the segment. `reset` would only re-render the same failed result.
 */
export default function BoardError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center p-6">
      <ErrorState message="The board could not be loaded." onRetry={retry} />
    </main>
  );
}
