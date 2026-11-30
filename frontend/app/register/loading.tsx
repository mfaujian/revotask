/** Without this file the root loading state, a skeleton of the board list, would show here. */
export default function RegisterLoading() {
  return (
    <main className="flex flex-1 items-start justify-center p-4 sm:p-8" aria-busy="true">
      <p role="status" className="text-sm text-slate-700">
        Loading
      </p>
    </main>
  );
}
