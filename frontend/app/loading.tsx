/* P3 loading state (FE-037): a skeleton of board cards with the same grid as BoardList. */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 p-4" aria-busy="true">
      <p role="status" className="sr-only">
        Loading boards
      </p>
      <div className="mb-4 h-8 w-32 animate-pulse rounded bg-slate-200" aria-hidden="true" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex min-h-24 flex-col gap-3 rounded-md border border-slate-300 p-4">
            <div className="h-5 w-2/3 animate-pulse rounded bg-slate-200" />
            <div className="h-5 w-20 animate-pulse rounded-full bg-slate-200" />
          </div>
        ))}
      </div>
    </main>
  );
}
