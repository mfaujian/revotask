/*
 * Dashboard board list (T-WEB-05, design §8.2 P3). Server Component: no state, no effects.
 * Each board links to /boards/<id> and shows the viewer's role in a BaseBadge
 * (AC-FR-BRD-006.1, FE-016). The role is spelled out as text, not colour alone.
 */
import Link from "next/link";
import BaseBadge from "./shared/BaseBadge";
import CreateBoardForm from "./CreateBoardForm";
import EmptyState from "./EmptyState";
import type { Board, Role } from "../types/api";

const ROLE_LABELS: Record<Role, string> = {
  administrator: "Administrator",
  member: "Member",
};

export interface BoardListProps {
  boards: Board[];
}

export default function BoardList({ boards }: BoardListProps) {
  if (boards.length === 0) {
    return (
      <EmptyState
        title="You have no boards yet"
        description="Create a board to start organising your tasks."
        action={<CreateBoardForm triggerLabel="Create board" />}
      />
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {boards.map((board) => (
        <li key={board.id}>
          <Link
            href={`/boards/${board.id}`}
            className="flex min-h-11 flex-col gap-2 rounded-md border border-slate-300 bg-white p-4 text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
          >
            <span className="text-base font-medium">{board.name}</span>
            <span>
              <BaseBadge variant={board.role === "administrator" ? "info" : "neutral"}>
                {ROLE_LABELS[board.role]}
              </BaseBadge>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
