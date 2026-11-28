import Link from "next/link";
import DueDate from "@/components/DueDate";
import BaseBadge from "@/components/shared/BaseBadge";
import { PRIORITY_BADGE_VARIANTS, PRIORITY_LABELS } from "@/lib/constants";
import { sortByNextUp } from "@/lib/nextUp";
import type { CardWithBoard } from "@/types/api";

/** Server Component. Cards grouped by board_name (AC-FR-FE-013). */

export interface MyTasksListProps {
  cards: CardWithBoard[];
}

function groupByBoardName(cards: CardWithBoard[]): [string, CardWithBoard[]][] {
  const groups = new Map<string, CardWithBoard[]>();
  for (const card of cards) {
    const group = groups.get(card.board_name);
    if (group) {
      group.push(card);
    } else {
      groups.set(card.board_name, [card]);
    }
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, group]) => [name, sortByNextUp(group)]);
}

export default function MyTasksList({ cards }: MyTasksListProps) {
  return (
    <div className="flex flex-col gap-6">
      {groupByBoardName(cards).map(([boardName, group]) => (
        <section key={boardName} aria-label={boardName}>
          <h2 className="text-lg font-semibold text-slate-900">{boardName}</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {group.map((card) => (
              <li key={card.id} className="rounded-md border border-slate-300 p-3">
                <Link
                  href={`/boards/${card.board_id}`}
                  className="block min-h-11 font-medium text-slate-900 underline focus:outline-2 focus:outline-offset-2 focus:outline-blue-700"
                >
                  {card.title}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-700">
                  <span>{card.column_name}</span>
                  <BaseBadge variant={PRIORITY_BADGE_VARIANTS[card.priority]}>
                    Priority: {PRIORITY_LABELS[card.priority]}
                  </BaseBadge>
                  {card.due_date ? (
                    <span>
                      Due <DueDate value={card.due_date} />
                    </span>
                  ) : null}
                  {card.completed_at ? <BaseBadge variant="success">Completed</BaseBadge> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
