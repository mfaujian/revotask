"use client";

import { useId, useState } from "react";
import BaseButton from "./shared/BaseButton";
import type { Card, ColumnWithCards } from "../types/api";

/** Keyboard alternative to dragging (design §8.8, FE-026). It calls the same moveCard as a
 *  drop, with the end position, so request, optimistic update and rollback are identical. */

export interface MoveToControlProps {
  card: Card;
  columns: ColumnWithCards[];
  moving: boolean;
  onMove: (columnId: string) => void;
}

export default function MoveToControl({ card, columns, moving, onMove }: MoveToControlProps) {
  const id = useId();
  const others = [...columns].sort((a, b) => a.order - b.order).filter((column) => column.id !== card.column_id);
  const [chosen, setChosen] = useState("");
  // Falls back to the first other column when the chosen one is where the card now is.
  const target = others.some((column) => column.id === chosen) ? chosen : (others[0]?.id ?? "");

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium text-slate-900">
          Move to column
        </label>
        <select
          id={id}
          value={target}
          disabled={others.length === 0}
          onChange={(event) => setChosen(event.target.value)}
          className="min-h-11 rounded-md border border-slate-500 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          {others.map((column) => (
            <option key={column.id} value={column.id}>
              {column.name}
            </option>
          ))}
        </select>
      </div>
      <BaseButton variant="secondary" loading={moving} disabled={target === ""} onClick={() => onMove(target)}>
        Move
      </BaseButton>
    </div>
  );
}
