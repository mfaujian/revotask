import Link from "next/link";
import { redirect } from "next/navigation";
import BoardView from "../../../components/BoardView";
import ErrorState from "../../../components/ErrorState";
import RefreshOnRestore from "../../../components/RefreshOnRestore";
import { apiClient } from "../../../lib/apiClient";
import { isApiError } from "../../../lib/errors";
import { getServerToken, handleServerError } from "../../../lib/serverAuth";
import { createSnapshotId } from "../../../lib/snapshot";
import type { BoardDetail } from "../../../types/api";

/**
 * P4 /boards/[id]. Server Component: fetches R05 with the session cookie token (OA-1, FE-010)
 * and passes the board as props to the client BoardView. It is a plain Server Component.
 */

function BoardUnavailable({ title, message }: { title: string; message: string }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 p-6">
      <ErrorState title={title} message={message} />
      <Link
        href="/"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-slate-500 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
      >
        Back to boards
      </Link>
    </main>
  );
}

export default async function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getServerToken();
  if (!token) {
    redirect("/login?reason=expired");
  }

  let board: BoardDetail;
  try {
    board = await apiClient.get<BoardDetail>(`/boards/${encodeURIComponent(id)}`, { token });
  } catch (error) {
    if (isApiError(error)) {
      if (error.statusCode === 403) {
        return (
          <BoardUnavailable
            title="You do not have access to this board"
            message="Return to your boards to continue."
          />
        );
      }
      // R05 answers 400 for a malformed id and 404 for a missing board.
      if (error.statusCode === 404 || error.statusCode === 400) {
        return (
          <BoardUnavailable
            title="Board not found"
            message="This board does not exist or was deleted."
          />
        );
      }
    }
    return handleServerError(error);
  }

  return (
    <>
      <RefreshOnRestore snapshotId={createSnapshotId()} />
      <BoardView initialBoard={board} />
    </>
  );
}
