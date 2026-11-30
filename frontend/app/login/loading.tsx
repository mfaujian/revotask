import AppBrand from "../../components/AppBrand";

/** Without this file the root loading state, a skeleton of the board list, would show here. */
export default function LoginLoading() {
  return (
    <main className="flex flex-1 flex-col items-center justify-start gap-6 p-4 sm:p-8" aria-busy="true">
      <AppBrand />
      <p role="status" className="text-sm text-slate-700">
        Loading
      </p>
    </main>
  );
}
