/* Skeleton of three columns (FE-037). Same column width as BoardColumn to avoid layout shift. */
export default function Loading() {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4" aria-busy="true">
      <p role="status" className="sr-only">
        Loading board
      </p>
      <div className="h-8 w-48 animate-pulse rounded bg-slate-200" aria-hidden="true" />
      <div className="flex items-start gap-4 overflow-x-auto pb-4" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            data-testid="column-skeleton"
            className="flex min-w-72 max-w-72 flex-none flex-col gap-3 rounded-lg border border-slate-300 bg-slate-50 p-3"
          >
            <div className="h-6 w-32 animate-pulse rounded bg-slate-200" />
            <div className="h-20 animate-pulse rounded bg-slate-200" />
            <div className="h-20 animate-pulse rounded bg-slate-200" />
          </div>
        ))}
      </div>
    </main>
  );
}
