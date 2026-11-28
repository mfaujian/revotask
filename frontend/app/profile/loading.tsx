export default function ProfileLoading() {
  return (
    <main className="flex flex-1 items-start justify-center p-4 sm:p-8" aria-busy="true">
      <div className="w-full max-w-lg animate-pulse rounded-lg border border-slate-300 bg-white p-6">
        <span className="sr-only" role="status">
          Loading profile
        </span>
        <div className="mb-6 h-6 w-1/3 rounded bg-slate-200" />
        <div className="mb-4 h-11 w-full rounded bg-slate-200" />
        <div className="mb-4 h-11 w-full rounded bg-slate-200" />
        <div className="h-11 w-32 rounded bg-slate-200" />
      </div>
    </main>
  );
}
