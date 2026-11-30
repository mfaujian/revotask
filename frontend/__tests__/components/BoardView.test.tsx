/**
 * T-WEB-06: BoardView, BoardColumn, forms and useBoardActions.
 * Covers AC-FR-FE-005.2 (render in order), AC-FR-FE-006.2 to .5 (create columns and cards),
 * AC-FR-FE-010.2 to .4 (WIP display, no blocking), FE-034 (validation) and FE-038 (empty states).
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BoardView from "@/components/BoardView";
import { ApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";
import type { BoardDetail, Card, ColumnWithCards } from "@/types/api";

const mockApi = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() };

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => mockApi }));
jest.mock("@/context/AuthContext", () => ({ useAuth: () => ({ logout: jest.fn() }) }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn() }));

const STAMP = "2025-01-01T00:00:00+00:00";

function makeCard(id: string, columnId: string, order: number, overrides: Partial<Card> = {}): Card {
  return {
    id,
    column_id: columnId,
    title: `Card ${id}`,
    description: null,
    priority: "medium",
    due_date: null,
    assignee_id: null,
    order,
    completed_at: null,
    created_at: STAMP,
    updated_at: STAMP,
    ...overrides,
  };
}

function makeColumn(id: string, name: string, order: number, cards: Card[] = []): ColumnWithCards {
  return { id, board_id: "b1", name, order, created_at: STAMP, updated_at: STAMP, cards };
}

function makeBoard(columns: ColumnWithCards[]): BoardDetail {
  return {
    id: "b1",
    name: "Launch",
    owner_id: "u1",
    role: "administrator",
    created_at: STAMP,
    updated_at: STAMP,
    members: [],
    columns,
  };
}

function cardsIn(count: number, columnId: string): Card[] {
  return Array.from({ length: count }, (_, index) => makeCard(`${columnId}-${index}`, columnId, (index + 1) * 1024));
}

describe("BoardView", () => {
  it("shows a newer server board after a refresh instead of keeping its first copy", () => {
    const { rerender } = render(<BoardView initialBoard={makeBoard([makeColumn("c1", "Ideas", 1024)])} />);
    expect(screen.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();

    rerender(<BoardView initialBoard={makeBoard([makeColumn("c1", "Ideas", 1024, [makeCard("k1", "c1", 1024)])])} />);

    expect(screen.getByRole("heading", { level: 3, name: "Card k1" })).toBeInTheDocument();
  });

  beforeEach(() => jest.clearAllMocks());

  it("AC-FR-FE-005.2: renders columns and cards in order from props", () => {
    const board = makeBoard([
      makeColumn("c2", "Done", 2048),
      makeColumn("c1", "Ideas", 1024, [
        makeCard("k2", "c1", 2048, { title: "Second" }),
        makeCard("k1", "c1", 1024, { title: "First" }),
      ]),
    ]);
    render(<BoardView initialBoard={board} />);

    expect(screen.getByRole("heading", { level: 1, name: "Launch" })).toBeInTheDocument();
    const columnNames = screen.getAllByRole("heading", { level: 2 }).map((node) => node.textContent);
    expect(columnNames).toEqual(["Ideas", "Done"]);
    const cardTitles = screen.getAllByRole("heading", { level: 3 }).map((node) => node.textContent);
    expect(cardTitles).toEqual(["First", "Second"]);
  });

  it("AC-FR-FE-010.2, .4: 4 active cards show no WIP badge, 5 show 'WIP limit exceeded'", () => {
    const board = makeBoard([
      makeColumn("c1", "Today's Focus", 1024, cardsIn(4, "c1")),
      makeColumn("c2", "Ideas", 2048, cardsIn(5, "c2")),
    ]);
    render(<BoardView initialBoard={board} />);

    const four = screen.getByRole("region", { name: "Today's Focus" });
    const five = screen.getByRole("region", { name: "Ideas" });
    expect(within(four).queryByText("WIP limit exceeded")).not.toBeInTheDocument();
    expect(within(five).getByText("WIP limit exceeded")).toBeInTheDocument();
    expect(five).toHaveAttribute("data-wip-exceeded", "true");
    expect(four).not.toHaveAttribute("data-wip-exceeded");
  });

  it("AC-FR-FE-010.3: a column over the limit raises no confirm and no dialog", () => {
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
    render(<BoardView initialBoard={makeBoard([makeColumn("c1", "Ideas", 1024, cardsIn(6, "c1"))])} />);

    expect(confirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    confirm.mockRestore();
  });

  it("FE-038: empty column shows 'No cards yet' with 'Add card'", () => {
    render(<BoardView initialBoard={makeBoard([makeColumn("c1", "Ideas", 1024)])} />);
    const column = screen.getByRole("region", { name: "Ideas" });
    expect(within(column).getByText("No cards yet")).toBeInTheDocument();
    expect(within(column).getByRole("button", { name: "Add card" })).toBeInTheDocument();
  });

  it("FE-038: a board without columns shows 'No columns yet' with 'Add column'", () => {
    render(<BoardView initialBoard={makeBoard([])} />);
    expect(screen.getByText("No columns yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add column" })).toBeInTheDocument();
  });

  it("AC-FR-FE-006.2, .5: the created column is the server-returned item, appended after the last column", async () => {
    const user = userEvent.setup();
    mockApi.post.mockResolvedValue({
      id: "c9",
      board_id: "b1",
      name: "Server Review",
      order: 3072,
      created_at: STAMP,
      updated_at: STAMP,
    });
    render(<BoardView initialBoard={makeBoard([makeColumn("c1", "Ideas", 1024)])} />);

    await user.click(screen.getByRole("button", { name: "Add column" }));
    const dialog = screen.getByRole("dialog", { name: "Add column" });
    await user.type(within(dialog).getByLabelText("Column name"), "  Review ");
    await user.click(within(dialog).getByRole("button", { name: "Create column" }));

    expect(mockApi.post).toHaveBeenCalledTimes(1);
    expect(mockApi.post).toHaveBeenCalledWith("/boards/b1/columns", { name: "Review" });
    expect(await screen.findByRole("heading", { level: 2, name: "Server Review" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const names = screen.getAllByRole("heading", { level: 2 }).map((node) => node.textContent);
    expect(names).toEqual(["Ideas", "Server Review"]);
  });

  it("AC-FR-FE-006.3, .5: the created card is the server-returned item, at the end of its column", async () => {
    const user = userEvent.setup();
    mockApi.post.mockResolvedValue(makeCard("k9", "c1", 2048, { title: "Server Title", priority: "high" }));
    const existing = makeCard("k1", "c1", 1024, { title: "Existing" });
    render(
      <BoardView initialBoard={makeBoard([makeColumn("c1", "Ideas", 1024, [existing]), makeColumn("c2", "Done", 2048)])} />,
    );

    const column = screen.getByRole("region", { name: "Ideas" });
    await user.click(within(column).getByRole("button", { name: "Add card" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Title"), "Typed title");
    await user.click(within(dialog).getByRole("button", { name: "Create card" }));

    expect(mockApi.post).toHaveBeenCalledTimes(1);
    expect(mockApi.post).toHaveBeenCalledWith("/columns/c1/cards", { title: "Typed title", priority: "medium" });
    const updated = screen.getByRole("region", { name: "Ideas" });
    expect(await within(updated).findByRole("heading", { level: 3, name: "Server Title" })).toBeInTheDocument();
    expect(screen.queryByText("Typed title")).not.toBeInTheDocument();
    const titles = within(updated).getAllByRole("heading", { level: 3 }).map((node) => node.textContent);
    expect(titles).toEqual(["Existing", "Server Title"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("FE-034: a blank title is rejected without a request", async () => {
    const user = userEvent.setup();
    render(<BoardView initialBoard={makeBoard([makeColumn("c1", "Ideas", 1024)])} />);

    await user.click(screen.getByRole("button", { name: "Add card" }));
    await user.click(screen.getByRole("button", { name: "Create card" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Card title is required.");
    expect(mockApi.post).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-006.4: a failed create shows the backend message in a toast and keeps the form", async () => {
    const user = userEvent.setup();
    mockApi.post.mockRejectedValue(new ApiError("Column name already exists", 409));
    render(<BoardView initialBoard={makeBoard([makeColumn("c1", "Ideas", 1024)])} />);

    await user.click(screen.getByRole("button", { name: "Add column" }));
    await user.type(screen.getByLabelText("Column name"), "Ideas");
    await user.click(screen.getByRole("button", { name: "Create column" }));

    expect(showError).toHaveBeenCalledWith("Column name already exists");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("Column name")).toHaveValue("Ideas");
    // No phantom column: only the original column region exists.
    expect(screen.getAllByRole("region")).toHaveLength(1);
  });
});
