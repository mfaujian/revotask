/**
 * T-WEB-07: native drag-and-drop with optimistic moves, through BoardView.
 * AC-FR-FE-008.1 to .6, AC-FR-FE-009.1 to .4, AC-FR-FE-017.2, AC-FR-FE-010.3, AC-NFR-PRF-003.1.
 */
import fs from "node:fs";
import path from "node:path";
import { act, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import BoardView from "@/components/BoardView";
import { proposeOrder } from "@/hooks/useDragAndDrop";
import { ApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";
import type { BoardDetail, Card, ColumnWithCards } from "@/types/api";

const mockApi = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() };
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn(), push: jest.fn() }) }));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => mockApi }));
jest.mock("@/context/AuthContext", () => ({ useAuth: () => ({ logout: jest.fn() }) }));
jest.mock("@/lib/toast", () => ({ showError: jest.fn() }));

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [IDEAS, DONE, A, B, C, D] = [1, 2, 11, 12, 13, 14].map(id);
const STAMP = "2025-01-01T00:00:00+00:00";

function card(cardId: string, columnId: string, order: number, title: string): Card {
  return {
    id: cardId, column_id: columnId, title, description: null, priority: "medium", due_date: null,
    assignee_id: null, order, completed_at: null, created_at: STAMP, updated_at: STAMP,
  };
}

function column(columnId: string, name: string, order: number, cards: Card[]): ColumnWithCards {
  return { id: columnId, board_id: "b1", name, order, created_at: STAMP, updated_at: STAMP, cards };
}

function board(doneCards: Card[] = [card(C, DONE, 1024, "Gamma"), card(D, DONE, 2048, "Delta")]): BoardDetail {
  return {
    id: "b1", name: "Launch", owner_id: "u1", role: "administrator", created_at: STAMP,
    updated_at: STAMP, members: [],
    columns: [
      column(IDEAS, "Ideas", 1024, [card(A, IDEAS, 1024, "Alpha"), card(B, IDEAS, 2048, "Beta")]),
      column(DONE, "Done", 2048, doneCards),
    ],
  };
}

const region = (name: string) => screen.getByRole("region", { name });
const titles = (name: string) =>
  within(region(name)).queryAllByRole("heading", { level: 3 }).map((node) => node.textContent);
const article = (title: string) => screen.getByRole("heading", { name: title }).closest("article")!;

function dataTransfer() {
  const data = new Map<string, string>();
  return {
    setData: (type: string, value: string) => data.set(type, value),
    getData: (type: string) => data.get(type) ?? "",
    effectAllowed: "none",
  };
}

/** jsdom has no layout: every element reports a box at y = 0 with this height. */
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: 0, height: 100 } as DOMRect);
});
afterEach(() => jest.restoreAllMocks());

function dragOver(element: Element, transfer: ReturnType<typeof dataTransfer>, clientY: number) {
  const event = createEvent.dragOver(element, { dataTransfer: transfer });
  Object.defineProperty(event, "clientY", { value: clientY });
  fireEvent(element, event);
}

/** Drag `title` onto a card (upper or lower half) or onto a column's empty space. */
async function drag(title: string, onto: Element, clientY: number) {
  const transfer = dataTransfer();
  fireEvent.dragStart(article(title), { dataTransfer: transfer });
  dragOver(onto, transfer, clientY);
  await act(async () => {
    fireEvent.drop(onto, { dataTransfer: transfer });
    fireEvent.dragEnd(article(title) ?? onto);
  });
}

const echo = () =>
  mockApi.patch.mockImplementation(async (url: string, body: { column_id: string; order: number }) => ({
    ...card(url.split("/")[2], body.column_id, body.order, "Alpha"),
  }));

describe("proposeOrder (design §8.8 step 4)", () => {
  const siblings = [card(C, DONE, 1000, "c"), card(D, DONE, 3000, "d")];
  it.each([
    ["an empty column", [], 0, 1024],
    ["before the first", siblings, 0, 500],
    ["between two cards", siblings, 1, 2000],
    ["after the last", siblings, 2, 4024],
  ])("handles %s", (_label, cards, index, expected) => {
    expect(proposeOrder(cards as Card[], index as number)).toBe(expected);
  });
});

describe("drag-and-drop", () => {
  it("AC-FR-FE-008.1: cards are natively draggable", () => {
    render(<BoardView initialBoard={board()} />);
    expect(article("Alpha")).toHaveAttribute("draggable", "true");
  });

  it("AC-FR-FE-008.2: no drag-and-drop library is a dependency", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8"));
    const names = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });
    expect(names.filter((name) => /dnd|drag|sortable/i.test(name))).toEqual([]);
  });

  it("AC-FR-FE-008.3, AC-FR-FE-009.1, AC-NFR-PRF-003.1: shows the move before one UUID request resolves", async () => {
    mockApi.patch.mockReturnValue(new Promise(() => undefined));
    render(<BoardView initialBoard={board()} />);

    await drag("Alpha", article("Delta"), 10); // upper half: between Gamma and Delta

    expect(titles("Done")).toEqual(["Gamma", "Alpha", "Delta"]);
    expect(titles("Ideas")).toEqual(["Beta"]);
    expect(mockApi.patch).toHaveBeenCalledTimes(1);
    expect(mockApi.patch).toHaveBeenCalledWith(
      `/cards/${A}/position`, { column_id: DONE, order: 1536 }, { signal: expect.any(AbortSignal) });
  });

  it.each([
    ["lower half of the last card", 90, 3072, ["Gamma", "Delta", "Alpha"]],
    ["upper half of the first card", 10, 512, ["Alpha", "Gamma", "Delta"]],
  ])("drops on the %s", async (_label, y, order, expected) => {
    echo();
    render(<BoardView initialBoard={board()} />);
    await drag("Alpha", article(y > 50 ? "Delta" : "Gamma"), y);
    expect(mockApi.patch.mock.calls[0][1]).toEqual({ column_id: DONE, order });
    expect(titles("Done")).toEqual(expected);
    expect(mockApi.get).not.toHaveBeenCalled();
  });

  it("dropping on a column's empty space appends, and an empty column gets 1024", async () => {
    echo();
    render(<BoardView initialBoard={board([])} />);
    await drag("Alpha", region("Done"), 500);
    expect(mockApi.patch.mock.calls[0][1]).toEqual({ column_id: DONE, order: 1024 });
    expect(titles("Done")).toEqual(["Alpha"]);
  });

  it("AC-FR-FE-009.2, .4: a failure restores column and position and the toast comes from useErrorHandler", async () => {
    mockApi.patch.mockRejectedValue(new ApiError("You do not have access to this board", 403));
    render(<BoardView initialBoard={board()} />);

    await drag("Alpha", article("Gamma"), 10);

    expect(titles("Ideas")).toEqual(["Alpha", "Beta"]);
    expect(titles("Done")).toEqual(["Gamma", "Delta"]);
    expect(showError).toHaveBeenCalledWith("You do not have access to this board");
    const source = fs.readFileSync(path.join(process.cwd(), "hooks/useDragAndDrop.ts"), "utf8");
    expect(source).not.toMatch(/lib\/toast|showError|toast\./);
  });

  it("FE-024: a failed move does not undo another card's saved move", async () => {
    let rejectFirst!: (error: unknown) => void;
    mockApi.patch.mockReturnValueOnce(new Promise((_resolve, reject) => (rejectFirst = reject)));
    render(<BoardView initialBoard={board()} />);
    await drag("Alpha", region("Done"), 500);
    mockApi.patch.mockImplementationOnce(async (_url, body) => card(B, body.column_id, body.order, "Beta"));
    await drag("Beta", region("Done"), 500);

    await act(async () => rejectFirst(new ApiError("Conflict", 409)));

    expect(titles("Ideas")).toEqual(["Alpha"]);
    expect(titles("Done")).toEqual(["Gamma", "Delta", "Beta"]);
  });

  it("AC-FR-FE-009.3: a different server order replaces the card and reloads the board with R05", async () => {
    mockApi.patch.mockResolvedValue(card(A, DONE, 2048, "Alpha"));
    mockApi.get.mockResolvedValue(board([card(C, DONE, 1024, "Gamma"), card(A, DONE, 2048, "Alpha"), card(D, DONE, 3072, "Delta")]));
    render(<BoardView initialBoard={board()} />);

    await drag("Alpha", article("Delta"), 10);

    expect(mockApi.get).toHaveBeenCalledTimes(1);
    expect(mockApi.get.mock.calls[0][0]).toBe("/boards/b1");
    expect(titles("Done")).toEqual(["Gamma", "Alpha", "Delta"]);
  });

  it("AC-FR-FE-008.5: a card in flight cannot be dragged again", async () => {
    mockApi.patch.mockReturnValue(new Promise(() => undefined));
    render(<BoardView initialBoard={board()} />);
    await drag("Alpha", region("Done"), 500);

    expect(article("Alpha")).toHaveAttribute("draggable", "false");
    await drag("Alpha", region("Ideas"), 500);
    expect(mockApi.patch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["not a UUID", "not-a-uuid"],
    ["a UUID of no card here", id(999)],
  ])("AC-FR-FE-008.4: a dropped id that is %s sends nothing", async (_label, dropped) => {
    render(<BoardView initialBoard={board()} />);
    const transfer = dataTransfer();
    transfer.setData("text/plain", dropped);
    await act(async () => void fireEvent.drop(region("Done"), { dataTransfer: transfer }));
    expect(mockApi.patch).not.toHaveBeenCalled();
    expect(titles("Ideas")).toEqual(["Alpha", "Beta"]);
  });

  it("AC-FR-FE-008.4: a column without a valid UUID sends nothing", async () => {
    const broken = board();
    broken.columns[1] = column("nope", "Done", 2048, []);
    render(<BoardView initialBoard={broken} />);
    await drag("Alpha", region("Done"), 500);
    expect(mockApi.patch).not.toHaveBeenCalled();
    expect(titles("Ideas")).toEqual(["Alpha", "Beta"]);
  });

  it("dropping a card back where it was sends nothing", async () => {
    render(<BoardView initialBoard={board()} />);
    await drag("Alpha", article("Alpha"), 10);
    expect(mockApi.patch).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-008.6: highlights the column under the pointer until the drag ends", () => {
    render(<BoardView initialBoard={board()} />);
    const transfer = dataTransfer();
    fireEvent.dragStart(article("Alpha"), { dataTransfer: transfer });
    dragOver(region("Done"), transfer, 500);
    expect(region("Done")).toHaveAttribute("data-drop-target", "true");
    expect(region("Done").className).toContain("ring-2");
    expect(region("Ideas")).not.toHaveAttribute("data-drop-target");
    fireEvent.dragEnd(article("Alpha"));
    expect(region("Done")).not.toHaveAttribute("data-drop-target");
  });

  it("AC-FR-FE-010.3: a drop above the WIP limit proceeds with no dialog and the warning appears", async () => {
    echo();
    const confirm = jest.spyOn(window, "confirm");
    const four = [1, 2, 3, 4].map((n) => card(id(20 + n), DONE, n * 1024, `Done ${n}`));
    render(<BoardView initialBoard={board(four)} />);

    await drag("Alpha", region("Done"), 500);

    expect(mockApi.patch).toHaveBeenCalledTimes(1);
    expect(within(region("Done")).getByText("WIP limit exceeded")).toBeInTheDocument();
    expect(confirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
