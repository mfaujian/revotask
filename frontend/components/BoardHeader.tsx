import BaseBadge from "./shared/BaseBadge";
import BaseButton from "./shared/BaseButton";
import type { Board } from "../types/api";

/** Board title, the viewer's role and, for the administrator, "Delete board" (design §8.2 P4). */

export interface BoardHeaderProps {
  board: Pick<Board, "name" | "role">;
  onDelete?: () => void;
}

export default function BoardHeader({ board, onDelete }: BoardHeaderProps) {
  return (
    <header className="flex flex-wrap items-center gap-3">
      <h1 className="break-words text-2xl font-semibold text-slate-900">{board.name}</h1>
      <BaseBadge variant={board.role === "administrator" ? "info" : "neutral"}>
        {board.role === "administrator" ? "Administrator" : "Member"}
      </BaseBadge>
      {board.role === "administrator" && onDelete ? (
        <BaseButton variant="destructive" className="ml-auto" onClick={onDelete}>
          Delete board
        </BaseButton>
      ) : null}
    </header>
  );
}
