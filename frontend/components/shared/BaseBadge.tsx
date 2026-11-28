/*
 * Badge palette (background / text, all 100 / 900 pairs of the Tailwind default palette):
 *   neutral bg-slate-100 text-slate-900    info    bg-blue-100  text-blue-900
 *   warning bg-amber-100 text-amber-900    danger  bg-red-100   text-red-900
 *   success bg-green-100 text-green-900
 * Meaning never relies on colour alone: every badge has visible text or an aria-label (FE-016).
 */
import type { ReactNode } from "react";

export type BaseBadgeVariant = "neutral" | "info" | "warning" | "danger" | "success";

type BaseBadgeContent =
  | { children: ReactNode; "aria-label"?: string }
  | { children?: undefined; "aria-label": string };

export type BaseBadgeProps = BaseBadgeContent & {
  variant?: BaseBadgeVariant;
  className?: string;
};

const VARIANT_CLASSES: Record<BaseBadgeVariant, string> = {
  neutral: "bg-slate-100 text-slate-900",
  info: "bg-blue-100 text-blue-900",
  warning: "bg-amber-100 text-amber-900",
  danger: "bg-red-100 text-red-900",
  success: "bg-green-100 text-green-900",
};

export default function BaseBadge({
  variant = "neutral",
  className,
  children,
  "aria-label": ariaLabel,
}: BaseBadgeProps) {
  const classes = [
    "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
    VARIANT_CLASSES[variant],
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes} data-variant={variant} aria-label={ariaLabel}>
      {children}
    </span>
  );
}
