"use client";

import { useEffect, useState } from "react";
import CommentForm from "./CommentForm";
import CommentItem from "./CommentItem";
import { useAuth } from "../context/AuthContext";
import type { BoardActions } from "../hooks/useBoardActions";
import type { Comment } from "../types/api";

/** The card's comments, loaded when the modal opens (R18), oldest first, with the add form.
 *  Created and edited comments are the server's responses, never optimistic. */

export interface CommentListProps {
  cardId: string;
  actions: Pick<BoardActions, "listComments" | "createComment" | "updateComment">;
}

/** The loaded list can be older than what the user added or edited while it was loading:
 *  every comment already shown is newer, so it replaces or follows the loaded ones. */
function mergeLoaded(loaded: Comment[], shown: Comment[]): Comment[] {
  const newer = new Map(shown.map((comment) => [comment.id, comment]));
  const loadedIds = new Set(loaded.map((comment) => comment.id));
  return [
    ...loaded.map((comment) => newer.get(comment.id) ?? comment),
    ...shown.filter((comment) => !loadedIds.has(comment.id)),
  ];
}

export default function CommentList({ cardId, actions }: CommentListProps) {
  const { user } = useAuth();
  const { listComments, createComment, updateComment } = actions;
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void listComments(cardId, controller.signal).then((loaded) => {
      if (controller.signal.aborted) return;
      if (loaded) setComments((current) => mergeLoaded(loaded, current ?? []));
      else setFailed(true);
    });
    return () => controller.abort();
  }, [cardId, listComments]);

  async function add(content: string): Promise<boolean> {
    const created = await createComment(cardId, content);
    if (created) setComments((current) => [...(current ?? []), created]);
    return created !== null;
  }

  async function save(commentId: string, content: string): Promise<boolean> {
    const updated = await updateComment(commentId, content);
    if (updated) {
      setComments((current) => (current ?? []).map((item) => (item.id === commentId ? updated : item)));
    }
    return updated !== null;
  }

  return (
    <section aria-label="Comments" className="flex flex-col gap-3">
      <h3 className="text-base font-semibold text-slate-900">Comments</h3>
      {comments === null ? (
        <p role="status" className="text-sm text-slate-700">
          {failed ? "Comments could not be loaded." : "Loading comments"}
        </p>
      ) : comments.length === 0 ? (
        <p className="text-sm text-slate-700">No comments yet</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} canEdit={comment.author_id === user?.id} onSave={save} />
          ))}
        </ul>
      )}
      <CommentForm label="Add a comment" submitLabel="Post comment" onSubmit={add} />
    </section>
  );
}
