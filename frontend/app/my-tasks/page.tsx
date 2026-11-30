import { redirect } from "next/navigation";
import EmptyState from "@/components/EmptyState";
import MyTasksList from "@/components/MyTasksList";
import NextUpSpotlight from "@/components/NextUpSpotlight";
import RefreshOnRestore from "@/components/RefreshOnRestore";
import { apiClient } from "@/lib/apiClient";
import { selectNextUp } from "@/lib/nextUp";
import { getServerToken, handleServerError } from "@/lib/serverAuth";
import { createSnapshotId } from "@/lib/snapshot";
import type { CardWithBoard } from "@/types/api";

/**
 * P5 /my-tasks. Server Component (FE-010, OA-1). One R16 request, no other cards request.
 * Next Up is recomputed on every load and never persisted (FE-043).
 */
export default async function MyTasksPage() {
  const token = await getServerToken();
  if (!token) {
    redirect("/login?reason=expired");
  }

  let cards: CardWithBoard[];
  try {
    cards = await apiClient.get<CardWithBoard[]>("/cards?assignee=me", { token });
  } catch (error) {
    handleServerError(error);
  }

  const nextUp = selectNextUp(cards);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4">
      <RefreshOnRestore snapshotId={createSnapshotId()} />
      <h1 className="text-2xl font-semibold text-slate-900">My Tasks</h1>
      {cards.length === 0 ? (
        <EmptyState title="No cards are assigned to you" />
      ) : (
        <>
          {nextUp ? <NextUpSpotlight card={nextUp} /> : <EmptyState title="No open tasks" />}
          <MyTasksList cards={cards} />
        </>
      )}
    </main>
  );
}
