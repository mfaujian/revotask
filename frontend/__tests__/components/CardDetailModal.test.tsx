/**
 * T-WEB-09: card detail, comments and keyboard move through BoardView.
 * AC-FR-FE-012.1 to .6, AC-NFR-UX-002.1, .2.
 */
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BoardView from "@/components/BoardView";
import { toLocalInput } from "@/components/CardForm";
import { ApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";
import type { BoardDetail, Card, Comment } from "@/types/api";

const mockApi = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() };
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => mockApi }));
jest.mock("@/context/AuthContext", () => ({ useAuth: () => ({ user: { id: "me" }, logout: jest.fn() }) }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn() }));

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [IDEAS, DONE, CARD] = [1, 2, 11].map(id);
const STAMP = "2025-01-01T00:00:00+00:00";
const card: Card = {
  id: CARD, column_id: IDEAS, title: "Write spec", description: null, priority: "medium",
  due_date: "2020-01-01T10:00:30+00:00", assignee_id: null, order: 1024, completed_at: null,
  created_at: STAMP, updated_at: STAMP,
};
const board: BoardDetail = {
  id: "b1", name: "Launch", owner_id: "me", role: "administrator", created_at: STAMP,
  updated_at: STAMP, members: [],
  columns: [
    { id: IDEAS, board_id: "b1", name: "Ideas", order: 1, created_at: STAMP, updated_at: STAMP, cards: [card] },
    { id: DONE, board_id: "b1", name: "Done", order: 2, created_at: STAMP, updated_at: STAMP, cards: [] },
  ],
};
const comment = (commentId: string, author: string, content: string): Comment => ({
  id: commentId, card_id: CARD, author_id: author, author_name: author === "me" ? "Me" : "Olive",
  content, created_at: STAMP, updated_at: STAMP,
});

async function open(comments: Comment[] = [comment("c1", "other", "Theirs"), comment("c2", "me", "Mine")]) {
  mockApi.get.mockResolvedValue(comments);
  const user = userEvent.setup();
  render(<BoardView initialBoard={board} />);
  await user.click(screen.getByRole("button", { name: "Open details for Write spec" }));
  const dialog = screen.getByRole("dialog", { name: "Write spec" });
  await waitFor(() => expect(within(dialog).queryByText("Loading comments")).not.toBeInTheDocument());
  return { user, dialog };
}

const commentsRegion = () => screen.getByRole("region", { name: "Comments" });
const inColumn = (name: string) =>
  within(screen.getByRole("region", { name })).queryByRole("heading", { level: 3, name: "Write spec" });

describe("CardDetailModal", () => {
  beforeEach(() => jest.clearAllMocks());

  it("AC-FR-FE-012.1, .2: CommentList is inside the dialog and loads R18 on open, oldest first", async () => {
    const { dialog } = await open();

    expect(dialog).toContainElement(commentsRegion());
    expect(mockApi.get).toHaveBeenCalledWith(`/cards/${CARD}/comments`, { signal: expect.any(AbortSignal) });
    const rows = within(commentsRegion()).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining("Theirs"),
      expect.stringContaining("Mine"),
    ]);
  });

  it("shows 'No comments yet' and the card's badges", async () => {
    const { dialog } = await open([]);
    expect(within(dialog).getByText("No comments yet")).toBeInTheDocument();
    expect(within(dialog).getByText("Priority: Medium")).toBeInTheDocument();
    expect(within(dialog).getByText("Overdue")).toBeInTheDocument();
  });

  it("AC-FR-FE-012.3, .6: a new comment appears only from the server response", async () => {
    let finish!: (value: Comment) => void;
    mockApi.post.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { user, dialog } = await open([]);

    await user.type(within(dialog).getByLabelText("Add a comment"), "Typed text");
    await user.click(within(dialog).getByRole("button", { name: "Post comment" }));

    expect(mockApi.post).toHaveBeenCalledWith(`/cards/${CARD}/comments`, { content: "Typed text" });
    expect(within(commentsRegion()).queryAllByRole("listitem")).toHaveLength(0);
    await act(async () => finish(comment("c9", "me", "Server text")));
    expect(within(commentsRegion()).getByText("Server text")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Add a comment")).toHaveValue("");
  });

  it("only the author's comment has Edit, and there is no delete control for comments", async () => {
    await open();
    const [theirs, mine] = within(commentsRegion()).getAllByRole("listitem");
    expect(within(theirs).queryByRole("button")).not.toBeInTheDocument();
    expect(within(mine).getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(within(commentsRegion()).queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
  });

  it("AC-FR-FE-012.4: an edit sends R19 and shows the server response", async () => {
    mockApi.patch.mockResolvedValue(comment("c2", "me", "Server edit"));
    const { user } = await open();

    await user.click(within(commentsRegion()).getByRole("button", { name: "Edit" }));
    await user.clear(screen.getByLabelText("Edit comment"));
    await user.type(screen.getByLabelText("Edit comment"), "My edit");
    await user.click(screen.getByRole("button", { name: "Save comment" }));

    expect(mockApi.patch).toHaveBeenCalledWith("/comments/c2", { content: "My edit" });
    expect(await within(commentsRegion()).findByText("Server edit")).toBeInTheDocument();
    expect(screen.queryByLabelText("Edit comment")).not.toBeInTheDocument();
  });

  it.each([
    ["create", 400, "Add a comment", "Post comment"],
    ["edit", 403, "Edit comment", "Save comment"],
  ])("AC-FR-FE-012.5: a failed %s shows the backend message and keeps the typed text", async (kind, status, label, button) => {
    mockApi.post.mockRejectedValue(new ApiError("Backend says no", status));
    mockApi.patch.mockRejectedValue(new ApiError("Backend says no", status));
    const { user } = await open();

    if (kind === "edit") await user.click(within(commentsRegion()).getByRole("button", { name: "Edit" }));
    await user.clear(screen.getByLabelText(label));
    await user.type(screen.getByLabelText(label), "Keep me");
    await user.click(screen.getByRole("button", { name: button }));

    expect(showError).toHaveBeenCalledWith("Backend says no");
    expect(screen.getByLabelText(label)).toHaveValue("Keep me");
    expect(within(commentsRegion()).queryByText("Keep me", { selector: "p" })).not.toBeInTheDocument();
  });

  it("AC-NFR-UX-002.1, .2: the keyboard control moves the card through the same optimistic R15 path", async () => {
    mockApi.patch.mockReturnValue(new Promise(() => undefined));
    const { user, dialog } = await open();
    const move = within(dialog).getByRole("button", { name: "Move" });
    expect(within(dialog).getByLabelText("Move to column")).toHaveValue(DONE);

    move.focus();
    await user.keyboard("{Enter}");

    expect(mockApi.patch).toHaveBeenCalledWith(
      `/cards/${CARD}/position`, { column_id: DONE, order: 1024 }, { signal: expect.any(AbortSignal) });
    expect(inColumn("Done")).toBeInTheDocument();
  });

  it("AC-NFR-UX-002.2: a failed keyboard move rolls back with the backend message", async () => {
    mockApi.patch.mockRejectedValue(new ApiError("Resource changed, please retry", 409));
    const { user, dialog } = await open();

    await user.click(within(dialog).getByRole("button", { name: "Move" }));

    expect(inColumn("Ideas")).toBeInTheDocument();
    expect(inColumn("Done")).not.toBeInTheDocument();
    expect(showError).toHaveBeenCalledWith("Resource changed, please retry");
  });

  it("saves only changed fields with R13 and shows the server's card", async () => {
    mockApi.patch.mockResolvedValue({ ...card, title: "Server title", updated_at: "2025-02-01T00:00:00+00:00" });
    const { user, dialog } = await open();

    await user.click(within(dialog).getByRole("button", { name: "Save card" }));
    expect(within(dialog).getByText("No changes to save.")).toBeInTheDocument();
    expect(mockApi.patch).not.toHaveBeenCalled();

    await user.clear(within(dialog).getByLabelText("Title"));
    await user.type(within(dialog).getByLabelText("Title"), "Typed title");
    await user.click(within(dialog).getByRole("button", { name: "Save card" }));

    // The untouched due date, which has seconds, is not rewritten.
    expect(mockApi.patch).toHaveBeenCalledWith(`/cards/${CARD}`, { title: "Typed title" });
    expect(await screen.findByRole("dialog", { name: "Server title" })).toBeInTheDocument();
  });

  it("converts the local due-date input back to a UTC instant, and clearing sends null", async () => {
    mockApi.patch.mockResolvedValue({ ...card, due_date: null });
    const { user, dialog } = await open();
    const input = within(dialog).getByLabelText("Due date");
    expect(input).toHaveValue(toLocalInput(card.due_date));
    expect(new Date(toLocalInput("2025-06-01T17:00:00+00:00")).toISOString()).toBe("2025-06-01T17:00:00.000Z");

    await user.clear(input);
    await user.click(within(dialog).getByRole("button", { name: "Save card" }));

    expect(mockApi.patch).toHaveBeenCalledWith(`/cards/${CARD}`, { due_date: null });
  });

  it("deletes only after ConfirmDialog, then closes and removes the card", async () => {
    mockApi.delete.mockResolvedValue({ id: CARD, deleted: true });
    const { user, dialog } = await open();
    mockApi.get.mockResolvedValue({ ...board, columns: board.columns.map((column) => ({ ...column, cards: [] })) });

    await user.click(within(dialog).getByRole("button", { name: "Delete card" }));
    const confirm = screen.getByRole("dialog", { name: "Delete this card?" });
    await user.keyboard("{Escape}"); // closes the confirmation only
    expect(screen.getByRole("dialog", { name: "Write spec" })).toBeInTheDocument();
    expect(confirm).not.toBeInTheDocument();
    expect(mockApi.delete).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Delete card" }));
    await user.click(screen.getByRole("button", { name: "Confirm delete" }));

    expect(mockApi.delete).toHaveBeenCalledWith(`/cards/${CARD}`);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(inColumn("Ideas")).not.toBeInTheDocument();
  });
});
