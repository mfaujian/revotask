"use client";

/*
 * Board creation (T-WEB-05, design §8.4, R03). A trigger button plus the form in a
 * BaseModal overlay. Used by the AppHeader "New board" control and by the Dashboard
 * empty state. Not optimistic (FE-039): the new board comes from the server response,
 * then the user is taken to /boards/<id>. Failures go through useErrorHandler.
 *
 * The dialog is a separate component that mounts only while open, so the hooks that
 * need the router and the session run only when the form is shown.
 */
import { useId, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import BaseButton from "./shared/BaseButton";
import type { BaseButtonVariant } from "./shared/BaseButton";
import BaseModal from "./shared/BaseModal";
import { useApiClient } from "../hooks/useApiClient";
import { useErrorHandler } from "../hooks/useErrorHandler";
import type { Board } from "../types/api";

export const BOARD_NAME_MAX_LENGTH = 100;
export const BOARD_NAME_REQUIRED_MESSAGE = "Board name is required.";
export const BOARD_NAME_TOO_LONG_MESSAGE = `Board name must be at most ${BOARD_NAME_MAX_LENGTH} characters.`;

function validateName(value: string): string | null {
  const name = value.trim();
  if (name === "") return BOARD_NAME_REQUIRED_MESSAGE;
  if (name.length > BOARD_NAME_MAX_LENGTH) return BOARD_NAME_TOO_LONG_MESSAGE;
  return null;
}

function CreateBoardDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const client = useApiClient();
  const handleError = useErrorHandler();
  const inputId = useId();
  const errorId = useId();
  const [name, setName] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const problem = validateName(name);
    setFieldError(problem);
    if (problem) return;

    setSubmitting(true);
    try {
      const board = await client.post<Board>("/boards", { name: name.trim() });
      onClose();
      router.push(`/boards/${board.id}`);
    } catch (error) {
      handleError(error);
      setSubmitting(false);
    }
  }

  return (
    <BaseModal title="Create board" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={inputId} className="text-sm font-medium text-slate-900">
            Board name
          </label>
          <input
            id={inputId}
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={submitting}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? errorId : undefined}
            className="min-h-11 rounded-md border border-slate-500 px-3 text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          />
          {fieldError ? (
            <p id={errorId} className="text-sm text-red-900">
              {fieldError}
            </p>
          ) : null}
        </div>
        <div className="flex justify-end gap-2">
          <BaseButton variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </BaseButton>
          <BaseButton type="submit" loading={submitting}>
            Create
          </BaseButton>
        </div>
      </form>
    </BaseModal>
  );
}

export interface CreateBoardFormProps {
  /** Visible and accessible name of the trigger, for example "New board". */
  triggerLabel: string;
  triggerVariant?: BaseButtonVariant;
}

export default function CreateBoardForm({ triggerLabel, triggerVariant = "primary" }: CreateBoardFormProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <BaseButton variant={triggerVariant} onClick={() => setOpen(true)}>
        {triggerLabel}
      </BaseButton>
      {open ? <CreateBoardDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}
