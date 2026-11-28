import Link from "next/link";
import DueDate from "@/components/DueDate";
import BaseBadge from "@/components/shared/BaseBadge";
import { PRIORITY_BADGE_VARIANTS, PRIORITY_LABELS } from "@/lib/constants";
import type { CardWithBoard } from "@/types/api";

/** Server Component. Renders the one derived Next Up card (FE-043, AC-FR-FE-014). */

export interface NextUpSpotlightProps {
  card: CardWithBoard;
}

export default function NextUpSpotlight({ card }: NextUpSpotlightProps) {
  return (
    <section aria-labelledby="next-up-heading" className="rounded-lg border-2 border-blue-700 bg-white p-4">
      <h2 id="next-up-heading" className="text-sm font-semibold uppercase tracking-wide text-blue-900">
        Next Up
      </h2>
      <Link
        href={`/boards/${card.board_id}`}
        className="mt-2 block min-h-11 text-lg font-semibold text-slate-900 underline focus:outline-2 focus:outline-offset-2 focus:outline-blue-700"
      >
        {card.title}
      </Link>
      <p className="text-sm text-slate-700">
        {card.board_name} · {card.column_name}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <BaseBadge variant={PRIORITY_BADGE_VARIANTS[card.priority]}>Priority: {PRIORITY_LABELS[card.priority]}</BaseBadge>
        {card.due_date ? (
          <span className="text-sm text-slate-900">
            Due <DueDate value={card.due_date} />
          </span>
        ) : null}
      </div>
    </section>
  );
}
