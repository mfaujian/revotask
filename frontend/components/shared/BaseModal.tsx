"use client";

/*
 * Modal palette: panel bg-white text-slate-900 with border-slate-300,
 * backdrop bg-slate-900/60, focus ring ring-blue-700.
 * Buttons come from BaseButton (secondary close control).
 *
 * Presentations (FE-017):
 *  - overlay (default): role="dialog", aria-modal, aria-labelledby, focus trap and
 *    restore, Escape and a visible close control, body scroll lock.
 *  - page: the same shell inline. No dialog role, no trap, no lock, no close control.
 */
import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import BaseButton from "./BaseButton";

interface BaseModalCommon {
  title: string;
  children: ReactNode;
  className?: string;
}

export interface BaseModalOverlayProps extends BaseModalCommon {
  presentation?: "overlay";
  open?: boolean;
  onClose: () => void;
}

export interface BaseModalPageProps extends BaseModalCommon {
  presentation: "page";
}

export type BaseModalProps = BaseModalOverlayProps | BaseModalPageProps;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Open overlay dialogs, oldest first. Only the last one reacts to the keyboard, so a
 *  confirmation opened over another dialog owns Escape and the focus trap. */
const openDialogs: HTMLElement[] = [];

const PANEL_CLASSES = "w-full max-w-lg rounded-lg border border-slate-300 bg-white p-6 text-slate-900 shadow-lg";

function OverlayModal({ title, children, className, open = true, onClose }: BaseModalOverlayProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusables = (): HTMLElement[] => Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));

    // Prefer the first field or action of the content, fall back to the close control.
    const body = dialog.querySelector<HTMLElement>("[data-modal-body]");
    const first = body?.querySelector<HTMLElement>(FOCUSABLE) ?? focusables()[0] ?? dialog;
    first.focus();

    openDialogs.push(dialog);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== dialog) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        event.preventDefault();
        firstItem.focus();
      } else if (event.shiftKey && (active === firstItem || active === dialog)) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && active === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      openDialogs.splice(openDialogs.indexOf(dialog), 1);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && previouslyFocused.isConnected) previouslyFocused.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={[PANEL_CLASSES, "max-h-full overflow-y-auto", className].filter(Boolean).join(" ")}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          <BaseButton variant="secondary" aria-label="Close" onClick={onClose}>
            <span aria-hidden="true">×</span>
          </BaseButton>
        </div>
        <div data-modal-body>{children}</div>
      </div>
    </div>
  );
}

function PageModal({ title, children, className }: BaseModalPageProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={[PANEL_CLASSES, "mx-auto", className].filter(Boolean).join(" ")}>
      <h1 id={titleId} className="mb-4 text-lg font-semibold">
        {title}
      </h1>
      <div data-modal-body>{children}</div>
    </section>
  );
}

export default function BaseModal(props: BaseModalProps) {
  if (props.presentation === "page") return <PageModal {...props} />;
  return <OverlayModal {...props} />;
}
