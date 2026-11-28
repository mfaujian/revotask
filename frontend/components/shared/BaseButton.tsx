/*
 * Palette for shared components (Tailwind default palette, contrast against the
 * paired text colour is computed by T-WEB-14). The set is deliberately small:
 *   primary      bg-blue-700 / hover bg-blue-800, text-white
 *   secondary    bg-white, text-slate-900, border-slate-500
 *   destructive  bg-red-700 / hover bg-red-800, text-white
 *   focus ring   ring-blue-700 with ring-offset-2 (all interactive controls)
 *   disabled     opacity-60 (the colour pair itself is unchanged)
 * BaseBadge, BaseModal, EmptyState and ErrorState document their own pairs in
 * their file headers. Interactive controls use min-h-11 min-w-11 (44 px, FE-040).
 */
import type { ComponentPropsWithRef } from "react";

export type BaseButtonVariant = "primary" | "secondary" | "destructive";

export interface BaseButtonProps extends ComponentPropsWithRef<"button"> {
  variant?: BaseButtonVariant;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<BaseButtonVariant, string> = {
  primary: "bg-blue-700 text-white border border-blue-700 hover:bg-blue-800",
  secondary: "bg-white text-slate-900 border border-slate-500 hover:bg-slate-100",
  destructive: "bg-red-700 text-white border border-red-700 hover:bg-red-800",
};

export default function BaseButton({
  variant = "primary",
  loading = false,
  type = "button",
  disabled,
  className,
  children,
  ...rest
}: BaseButtonProps) {
  const classes = [
    "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2",
    "disabled:cursor-not-allowed disabled:opacity-60",
    VARIANT_CLASSES[variant],
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-variant={variant}
      className={classes}
    >
      {loading ? (
        <svg
          data-testid="base-button-spinner"
          aria-hidden="true"
          className="h-4 w-4 animate-spin"
          viewBox="0 0 24 24"
          fill="none"
        >
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity="0.25" />
          <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" />
        </svg>
      ) : null}
      {children}
    </button>
  );
}
