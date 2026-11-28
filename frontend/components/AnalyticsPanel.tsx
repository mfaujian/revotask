"use client";

import { useEffect, useId, useState } from "react";
import BaseButton from "./shared/BaseButton";
import type { BoardActions } from "../hooks/useBoardActions";
import type { Analytics } from "../types/api";

/**
 * Collapsible analytics for the administrator (design §8.4, §8.14). Loads R23 each time it
 * opens. Every figure comes from that response, never from the cards on screen (FE-042).
 */

function AnalyticsContent({ load }: { load: BoardActions["loadAnalytics"] }) {
  const [data, setData] = useState<Analytics | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result) setData(result);
      else setFailed(true);
    });
    return () => controller.abort();
  }, [load]);

  if (!data) {
    return (
      <p role="status" className="text-sm text-slate-700">
        {failed ? "Analytics could not be loaded." : "Loading analytics"}
      </p>
    );
  }

  return (
    <>
      <p className="text-base font-semibold text-slate-900">
        Completed this week: {data.completed_this_week.count}
      </p>
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Cards per column</h3>
        <ul className="text-sm text-slate-900">
          {data.cards_per_column.map((row) => (
            <li key={row.column_id}>
              {row.column_name}: {row.card_count}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Member activity</h3>
        <ul className="text-sm text-slate-900">
          {data.member_activity.map((row) => (
            <li key={row.user_id}>
              {row.name}: {row.assigned_cards} assigned, {row.comments} {row.comments === 1 ? "comment" : "comments"}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

export default function AnalyticsPanel({ load }: { load: BoardActions["loadAnalytics"] }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <div>
        <BaseButton
          variant="secondary"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen((value) => !value)}
        >
          Analytics
        </BaseButton>
      </div>
      {open ? (
        <section
          id={panelId}
          aria-label="Analytics"
          aria-live="polite"
          className="flex w-full max-w-xl flex-col gap-3 rounded-md border border-slate-300 bg-white p-3"
        >
          <AnalyticsContent load={load} />
        </section>
      ) : null}
    </div>
  );
}
