/*
 * P3 Dashboard (T-WEB-05). Server Component: fetches R04 with the cookie token and
 * API_BASE_URL (FE-010, OA-1). Interactivity lives in the client CreateBoardForm.
 * This page has no client directive, no auth hook and no browser storage (FE-003, FE-009).
 */
import { redirect } from "next/navigation";
import BoardList from "../components/BoardList";
import RefreshOnRestore from "../components/RefreshOnRestore";
import { apiClient } from "../lib/apiClient";
import { getServerToken, handleServerError } from "../lib/serverAuth";
import { createSnapshotId } from "../lib/snapshot";
import type { Board } from "../types/api";

export default async function DashboardPage() {
  const token = await getServerToken();
  if (!token) {
    redirect("/login");
  }

  let boards: Board[];
  try {
    boards = await apiClient.get<Board[]>("/boards", { token });
  } catch (error) {
    // A 401 redirects to /login?reason=expired. Anything else reaches error.tsx.
    handleServerError(error);
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 p-4">
      <RefreshOnRestore snapshotId={createSnapshotId()} />
      <h1 className="mb-4 text-2xl font-semibold text-slate-900">Boards</h1>
      <BoardList boards={boards} />
    </main>
  );
}
