export default function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4" aria-busy="true">
      <p role="status" aria-live="polite" className="sr-only">
        Loading your tasks
      </p>
      <div className="h-8 w-40 animate-pulse rounded bg-slate-200" />
      <div className="h-28 animate-pulse rounded-lg bg-slate-200" />
      <div className="h-20 animate-pulse rounded-md bg-slate-200" />
      <div className="h-20 animate-pulse rounded-md bg-slate-200" />
    </main>
  );
}
