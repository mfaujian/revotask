"use client";

/* Error boundary for P3 and routes without their own (design §8.3). Retry refetches the server data. */
import { startTransition } from "react";
import { useRouter } from "next/navigation";
import ErrorState from "../components/ErrorState";

export default function ErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 p-4">
      <ErrorState
        message="We could not load this page. Please try again."
        onRetry={() => {
          startTransition(() => {
            router.refresh();
            reset();
          });
        }}
      />
    </main>
  );
}
