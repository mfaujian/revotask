/**
 * T-WEB-11: column order, deletion and analytics through BoardView.
 * AC-FR-FE-021.4, AC-FR-BRD-006.3 (panel visibility), design §4.7, §8.4, §8.14.
 */
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BoardView from "@/components/BoardView";
import { ApiError } from "@/lib/errors";
import { showError, showSuccess } from "@/lib/toast";
import type { Analytics, BoardDetail, Card, ColumnWithCards, Role } from "@/types/api";

const mockApi = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() };
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: mockReplace, refresh: jest.fn() }) }));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => mockApi }));
jest.mock("@/context/AuthContext", () => ({ useAuth: () => ({ user: { id: "admin" }, logout: jest.fn() }) }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));

const STAMP = "2025-01-01T00:00:00+00:00";
const doneCard: Card = {
  id: "k1", column_id: "c3", title: "Shipped", description: null, priority: "medium", due_date: null,
  assignee_id: null, order: 1024, completed_at: STAMP, created_at: STAMP, updated_at: STAMP,
};
const column = (id: string, name: string, order: number, cards: Card[] = []): ColumnWithCards => ({
  id, board_id: "b1", name, order, created_at: STAMP, updated_at: STAMP, cards,
});
const board = (role: Role = "administrator", cards: Card[] = [doneCard]): BoardDetail => ({
  id: "b1", name: "Launch", owner_id: "admin", role, created_at: STAMP, updated_at: STAMP, members: [],
  columns: [column("c1", "Ideas", 1024), column("c2", "Focus", 2048), column("c3", "Done", 3072, cards)],
});
const names = () => screen.getAllByRole("heading", { level: 2 }).map((node) => node.textContent);
const click = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));

beforeEach(() => jest.clearAllMocks());

describe("column order", () => {
  it("'Move right' sends the complete new list and shows the server's order", async () => {
    mockApi.patch.mockResolvedValue([column("c2", "Focus", 1024), column("c1", "Ideas", 2048), column("c3", "Done", 3072)]);
    render(<BoardView initialBoard={board("member")} />);

    await click("Move right: Ideas");

    expect(mockApi.patch).toHaveBeenCalledWith("/boards/b1/columns/reorder", { column_ids: ["c2", "c1", "c3"] });
    expect(names()).toEqual(["Focus", "Ideas", "Done"]);
  });

  it("'Move left' works too, and both ends are disabled", async () => {
    mockApi.patch.mockResolvedValue([]);
    render(<BoardView initialBoard={board()} />);
    expect(screen.getByRole("button", { name: "Move left: Ideas" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move right: Done" })).toBeDisabled();

    await click("Move left: Done");

    expect(mockApi.patch.mock.calls[0][1]).toEqual({ column_ids: ["c1", "c3", "c2"] });
  });

  it("a 409 shows the backend message and reloads the board", async () => {
    mockApi.patch.mockRejectedValue(new ApiError("Column list is out of date. Reload the board.", 409));
    const fresh = board();
    fresh.columns.push(column("c4", "Added elsewhere", 4096));
    mockApi.get.mockResolvedValue(fresh);
    render(<BoardView initialBoard={board()} />);

    await click("Move right: Ideas");

    expect(showError).toHaveBeenCalledWith("Column list is out of date. Reload the board.");
    expect(mockApi.get).toHaveBeenCalledWith("/boards/b1");
    await waitFor(() => expect(names()).toEqual(["Ideas", "Focus", "Done", "Added elsewhere"]));
  });
});

describe("deletion (design §4.7)", () => {
  it("a member gets no delete control for columns or the board", () => {
    render(<BoardView initialBoard={board("member")} />);
    expect(screen.queryByRole("button", { name: /^Delete/ })).not.toBeInTheDocument();
  });

  it.each([
    ["Delete column: Done", "Delete this column?", "Column contains 1 active card(s). Move or delete them first.", "Delete column"],
    ["Delete board", "Delete this board?", "Board contains 1 active card(s). Move or delete them first.", "Delete board"],
  ])("'%s' with an active card shows the 409 text and disables confirm", async (control, title, text, confirm) => {
    render(<BoardView initialBoard={board()} />);
    await click(control);
    const dialog = screen.getByRole("dialog", { name: title });
    expect(dialog).toHaveTextContent(text);
    expect(within(dialog).getByRole("button", { name: confirm })).toBeDisabled();
    expect(mockApi.delete).not.toHaveBeenCalled();
  });

  it("deletes an empty column, removes it and shows a success toast", async () => {
    mockApi.delete.mockResolvedValue({ id: "c2", deleted: true });
    render(<BoardView initialBoard={board()} />);
    await click("Delete column: Focus");
    const dialog = screen.getByRole("dialog", { name: "Delete this column?" });
    expect(dialog).toHaveTextContent('Delete column "Focus"? This cannot be undone.');

    await userEvent.click(within(dialog).getByRole("button", { name: "Delete column" }));

    expect(mockApi.delete).toHaveBeenCalledWith("/columns/c2");
    expect(names()).toEqual(["Ideas", "Done"]);
    expect(showSuccess).toHaveBeenCalledWith("Column deleted.");
  });

  it("deletes an empty board and returns to the dashboard", async () => {
    mockApi.delete.mockResolvedValue({ id: "b1", deleted: true });
    render(<BoardView initialBoard={board("administrator", [])} />);
    await click("Delete board");
    const dialog = screen.getByRole("dialog", { name: "Delete this board?" });
    expect(dialog).toHaveTextContent(
      'Delete board "Launch"? Its columns will be permanently deleted. This cannot be undone.');

    await userEvent.click(within(dialog).getByRole("button", { name: "Delete board" }));

    expect(mockApi.delete).toHaveBeenCalledWith("/boards/b1");
    expect(mockReplace).toHaveBeenCalledWith("/");
    expect(showSuccess).toHaveBeenCalledWith("Board deleted.");
  });

  it("a 409 from the server keeps the column and shows the message", async () => {
    mockApi.delete.mockRejectedValue(new ApiError("Column contains 1 active card(s). Move or delete them first.", 409));
    render(<BoardView initialBoard={board()} />);
    await click("Delete column: Focus");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete column" }));

    expect(showError).toHaveBeenCalledWith("Column contains 1 active card(s). Move or delete them first.");
    expect(names()).toEqual(["Ideas", "Focus", "Done"]);
  });
});

describe("analytics panel", () => {
  const analytics: Analytics = {
    board_id: "b1",
    cards_per_column: [{ column_id: "c1", column_name: "Ideas", card_count: 2 }],
    completed_this_week: { count: 7, week_start: STAMP, week_end: STAMP },
    member_activity: [{ user_id: "admin", name: "Ada", assigned_cards: 1, comments: 3 }],
  };

  it("says '1 comment' for a single comment", async () => {
    mockApi.get.mockResolvedValue({
      ...analytics,
      member_activity: [{ user_id: "admin", name: "Ada", assigned_cards: 1, comments: 1 }],
    });
    render(<BoardView initialBoard={board()} />);
    await click("Analytics");
    expect(screen.getByRole("region", { name: "Analytics" })).toHaveTextContent(/Ada: 1 assigned, 1 comment$/);
  });

  it("AC-FR-BRD-006.3: a member has no panel and R23 is never requested", () => {
    render(<BoardView initialBoard={board("member")} />);
    expect(screen.queryByRole("button", { name: "Analytics" })).not.toBeInTheDocument();
    expect(mockApi.get).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-021.4: loads R23 on open and shows no weekly figure before the response", async () => {
    let finish!: (value: Analytics) => void;
    mockApi.get.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<BoardView initialBoard={board()} />);
    expect(mockApi.get).not.toHaveBeenCalled();

    await click("Analytics");
    expect(mockApi.get).toHaveBeenCalledWith("/boards/b1/analytics", { signal: expect.any(AbortSignal) });
    expect(screen.queryByText(/Completed this week/)).not.toBeInTheDocument();

    await act(async () => finish(analytics));
    const panel = screen.getByRole("region", { name: "Analytics" });
    // 7 comes from the response: the board on screen holds only one completed card.
    expect(within(panel).getByText("Completed this week: 7")).toBeInTheDocument();
    expect(panel).toHaveTextContent("Ideas: 2");
    expect(panel).toHaveTextContent("Ada: 1 assigned, 3 comments");
  });
});
