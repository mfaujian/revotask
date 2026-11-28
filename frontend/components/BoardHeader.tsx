import BaseBadge from "./shared/BaseBadge";
import type { Board } from "../types/api";

/** Board title and the viewer's role (design §8.2 P4). Later tasks add search, members and analytics. */

export interface BoardHeaderProps {
  board: Pick<Board, "name" | "role">;
}

export default function BoardHeader({ board }: BoardHeaderProps) {
  return (
    <header className="flex flex-wrap items-center gap-3">
      <h1 className="break-words text-2xl font-semibold text-slate-900">{board.name}</h1>
      <BaseBadge variant={board.role === "administrator" ? "info" : "neutral"}>
        {board.role === "administrator" ? "Administrator" : "Member"}
      </BaseBadge>
    </header>
  );
}
