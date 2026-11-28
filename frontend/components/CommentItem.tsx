"use client";

import { useState } from "react";
import CommentForm from "./CommentForm";
import DueDate from "./DueDate";
import BaseButton from "./shared/BaseButton";
import type { Comment } from "../types/api";

/** One comment. Only its author gets "Edit". There is no delete control (OQ-10). */

export interface CommentItemProps {
  comment: Comment;
  canEdit: boolean;
  onSave: (commentId: string, content: string) => Promise<boolean>;
}

export default function CommentItem({ comment, canEdit, onSave }: CommentItemProps) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="flex flex-col gap-2 rounded-md border border-slate-300 p-3">
      <p className="text-xs text-slate-700">
        <span className="font-medium text-slate-900">{comment.author_name}</span>{" "}
        <DueDate value={comment.created_at} />
      </p>
      {editing ? (
        <CommentForm
          label="Edit comment"
          submitLabel="Save comment"
          initialValue={comment.content}
          onCancel={() => setEditing(false)}
          onSubmit={async (content) => {
            const saved = await onSave(comment.id, content);
            if (saved) setEditing(false);
            return saved;
          }}
        />
      ) : (
        <>
          <p className="whitespace-pre-wrap break-words text-sm text-slate-900">{comment.content}</p>
          {canEdit ? (
            <div>
              <BaseButton variant="secondary" onClick={() => setEditing(true)}>
                Edit
              </BaseButton>
            </div>
          ) : null}
        </>
      )}
    </li>
  );
}
