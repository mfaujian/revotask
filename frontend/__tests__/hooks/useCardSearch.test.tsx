/** T-WEB-08: board search through BoardView (AC-FR-FE-011.1 to .6, design §8.10). */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import BoardView from "@/components/BoardView";
import { SEARCH_DEBOUNCE_MS } from "@/lib/constants";
import { ApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";
import type { BoardDetail, Card } from "@/types/api";

const mockApi = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() };
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => mockApi }));
jest.mock("@/context/AuthContext", () => ({ useAuth: () => ({ logout: jest.fn() }) }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn() }));

const STAMP = "2025-01-01T00:00:00+00:00";
const card = (id: string, title: string, order: number): Card => ({
  id, column_id: "c1", title, description: null, priority: "medium", due_date: null,
  assignee_id: null, order, completed_at: null, created_at: STAMP, updated_at: STAMP,
});
const cards = [1, 2, 3, 4, 5].map((n) => card(`k${n}`, n === 1 ? "Fix bug" : `Task ${n}`, n));
const board: BoardDetail = {
  id: "b1", name: "Launch", owner_id: "u1", role: "administrator", created_at: STAMP,
  updated_at: STAMP, members: [],
  columns: [{ id: "c1", board_id: "b1", name: "Ideas", order: 1, created_at: STAMP, updated_at: STAMP, cards }],
};

const type = (value: string) =>
  fireEvent.change(screen.getByRole("searchbox", { name: "Search cards" }), { target: { value } });
const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const shown = () => screen.queryAllByRole("heading", { level: 3 }).map((node) => node.textContent);
const signalOf = (call: number) => (mockApi.get.mock.calls[call][1] as { signal: AbortSignal }).signal;

describe("board search", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockApi.get.mockResolvedValue([cards[0]]);
  });
  afterEach(() => jest.useRealTimers());

  it("AC-FR-FE-011.1, .2: one request, 300 ms after the last keystroke and none before", async () => {
    expect(SEARCH_DEBOUNCE_MS).toBe(300);
    render(<BoardView initialBoard={board} />);
    for (const value of ["b", "bu", "bug"]) {
      type(value);
      await advance(200);
    }
    expect(mockApi.get).not.toHaveBeenCalled();
    await advance(99);
    expect(mockApi.get).not.toHaveBeenCalled();
    await advance(1);
    expect(mockApi.get).toHaveBeenCalledTimes(1);
  });

  it("AC-FR-FE-011.6: asks R16 and shows only the ids the server returned", async () => {
    mockApi.get.mockResolvedValue([cards[2]]); // "Task 3" does not contain the term
    render(<BoardView initialBoard={board} />);
    type("  a&b ");
    await advance(300);

    expect(mockApi.get.mock.calls[0][0]).toBe("/cards?board_id=b1&search=a%26b");
    expect(shown()).toEqual(["Task 3"]);
  });

  it("AC-FR-FE-011.3: blank input sends nothing and restores the whole board", async () => {
    render(<BoardView initialBoard={board} />);
    type("   ");
    await advance(1000);
    expect(mockApi.get).not.toHaveBeenCalled();

    type("bug");
    await advance(300);
    expect(shown()).toEqual(["Fix bug"]);
    type("");
    expect(shown()).toHaveLength(5);
    await advance(1000);
    expect(mockApi.get).toHaveBeenCalledTimes(1);
  });

  it("AC-FR-FE-011.4, .5: aborts the older request, drops its late answer and raises no toast", async () => {
    let finishFirst!: (value: Card[]) => void;
    mockApi.get
      .mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)))
      .mockResolvedValueOnce([cards[1]]);
    render(<BoardView initialBoard={board} />);
    type("ab");
    await advance(300);
    type("abc");
    await advance(300);

    expect(signalOf(0).aborted).toBe(true);
    expect(signalOf(1).aborted).toBe(false);
    await act(async () => finishFirst([cards[3]]));
    expect(shown()).toEqual(["Task 2"]);
    expect(showError).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-011.5: clearing the input aborts without a toast", async () => {
    mockApi.get.mockImplementation(
      (_path: string, { signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) =>
          signal.addEventListener("abort", () => reject(new ApiError("Request cancelled.", 0, { aborted: true }))),
        ),
    );
    render(<BoardView initialBoard={board} />);
    type("ab");
    await advance(300);
    await act(async () => void type(""));

    expect(signalOf(0).aborted).toBe(true);
    expect(showError).not.toHaveBeenCalled();
    expect(shown()).toHaveLength(5);
  });

  it("a failed search shows the backend message and keeps the board", async () => {
    mockApi.get.mockRejectedValue(new ApiError("Boom", 500));
    render(<BoardView initialBoard={board} />);
    type("bug");
    await advance(300);

    expect(showError).toHaveBeenCalledWith("Boom");
    expect(shown()).toHaveLength(5);
  });

  it("no result names the term and differs from the empty-board text", async () => {
    mockApi.get.mockResolvedValue([]);
    render(<BoardView initialBoard={board} />);
    type("zzz");
    await advance(300);

    expect(screen.getByText('No cards match "zzz"')).toBeInTheDocument();
    expect(screen.queryByText("No cards yet")).not.toBeInTheDocument();
    expect(screen.getByText("No matching cards")).toBeInTheDocument();
  });

  it("FE-025: hiding cards never changes the column count or the WIP warning", async () => {
    render(<BoardView initialBoard={board} />);
    type("bug");
    await advance(300);

    const column = screen.getByRole("region", { name: "Ideas" });
    expect(within(column).getByText("5 cards")).toBeInTheDocument();
    expect(within(column).getByText("WIP limit exceeded")).toBeInTheDocument();
  });

  it("design §8.8: dragging is off while searching, and the banner says so", () => {
    render(<BoardView initialBoard={board} />);
    const article = () => screen.getByRole("heading", { name: "Fix bug" }).closest("article")!;
    expect(article()).toHaveAttribute("draggable", "true");

    type("bug");

    expect(article()).toHaveAttribute("draggable", "false");
    expect(screen.getByText("Dragging is turned off while you search.")).toBeInTheDocument();
  });
});
