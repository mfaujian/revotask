"use client";

import { useId } from "react";

/** The "Search cards" input (design §8.10). A live filter, not a form. */

export interface BoardSearchProps {
  query: string;
  onChange: (query: string) => void;
}

export default function BoardSearch({ query, onChange }: BoardSearchProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-900">
        Search cards
      </label>
      <input
        id={id}
        type="search"
        value={query}
        maxLength={100}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-md border border-slate-500 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 sm:w-72"
      />
    </div>
  );
}
