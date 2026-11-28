/* Palette: title text-slate-900, description text-slate-700 on the page background (white). */
import type { ReactNode } from "react";

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export default function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-slate-400 p-6 text-center">
      <p className="text-base font-medium text-slate-900">{title}</p>
      {description ? <p className="text-sm text-slate-700">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
