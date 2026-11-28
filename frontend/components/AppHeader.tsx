"use client";

import Link from "next/link";
import { useAuth } from "../context/AuthContext";
import BaseButton from "./shared/BaseButton";
import CreateBoardForm from "./CreateBoardForm";
import NotificationBell from "./NotificationBell";

/**
 * Header for every page (design §8.2). Renders nothing for a visitor.
 * "New board" is T-WEB-05. NotificationBell (T-WEB-12) is mounted only for a signed-in user.
 */

const LINK_CLASSES =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-3 text-sm font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2";

export default function AppHeader() {
  const { user, logout } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <header className="flex flex-wrap items-center gap-2 border-b border-slate-300 bg-white px-4 py-2">
      <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
        <Link href="/" className={LINK_CLASSES}>
          Boards
        </Link>
        <Link href="/my-tasks" className={LINK_CLASSES}>
          My tasks
        </Link>
        <Link href="/profile" className={LINK_CLASSES}>
          Profile
        </Link>
      </nav>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <CreateBoardForm triggerLabel="New board" triggerVariant="secondary" />
        <NotificationBell />
        <span className="text-sm text-slate-900">{user.name}</span>
        <BaseButton
          variant="secondary"
          onClick={() => {
            void logout();
          }}
        >
          Log out
        </BaseButton>
      </div>
    </header>
  );
}
