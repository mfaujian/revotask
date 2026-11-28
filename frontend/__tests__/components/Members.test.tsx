/** T-WEB-10: member management and assignment controls through BoardView (AC-FR-FE-022.1 to .6). */
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BoardView from "@/components/BoardView";
import { ApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";
import type { BoardDetail, BoardMember, Card, Role } from "@/types/api";

const mockApi = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() };
const mockReplace = jest.fn();
let mockUserId = "admin";
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: mockReplace, refresh: jest.fn() }) }));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => mockApi }));
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ user: { id: mockUserId }, logout: jest.fn() }),
}));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));

const STAMP = "2025-01-01T00:00:00+00:00";
const card = (cardId: string, title: string, assignee: string | null, order: number): Card => ({
  id: cardId, column_id: "c1", title, description: null, priority: "medium", due_date: null,
  assignee_id: assignee, order, completed_at: null, created_at: STAMP, updated_at: STAMP,
});
const member = (memberId: string, name: string, assigned: number, role: Role = "member"): BoardMember => ({
  id: memberId, name, email: `${memberId}@example.com`, role, assigned_cards: assigned,
});

/** Bea holds two cards, Cal holds one, one card is unassigned. */
function board(role: Role = "administrator", cards?: Card[]): BoardDetail {
  const list = cards ?? [
    card("k1", "Bea one", "bea", 1), card("k2", "Bea two", "bea", 2),
    card("k3", "Cal only", "cal", 3), card("k4", "Free", null, 4),
  ];
  return {
    id: "b1", name: "Launch", owner_id: "admin", role, created_at: STAMP, updated_at: STAMP,
    members: [member("admin", "Ada", 0, "administrator"), member("bea", "Bea", 2), member("cal", "Cal", 1)],
    columns: [{ id: "c1", board_id: "b1", name: "Ideas", order: 1, created_at: STAMP, updated_at: STAMP, cards: list }],
  };
}

function setup(role: Role = "administrator", userId = "admin", initial = board(role)) {
  mockUserId = userId;
  mockApi.get.mockImplementation(async (path: string) => (path.endsWith("/comments") ? [] : initial));
  mockApi.patch.mockImplementation(async (path: string, body: { assignee_id?: string | null }) => ({
    ...initial.columns[0].cards.find((item) => path.endsWith(item.id))!,
    assignee_id: body.assignee_id ?? null,
  }));
  render(<BoardView initialBoard={initial} />);
  return userEvent.setup();
}

type User = ReturnType<typeof userEvent.setup>;
const openPanel = async (user: User) => {
  await user.click(screen.getByRole("button", { name: /^Members \(/ }));
  return screen.getByRole("region", { name: "Members" });
};
const openCard = async (user: User, title: string) => {
  await user.click(screen.getByRole("button", { name: `Open details for ${title}` }));
  return screen.getByRole("dialog", { name: title });
};
const boardReloads = () => mockApi.get.mock.calls.filter(([path]) => path === "/boards/b1").length;
const WARNING_TITLE = "Access to the board will be removed";

beforeEach(() => jest.clearAllMocks());

describe("members panel", () => {
  it("AC-FR-FE-022.1: lists the administrator and every member with name, email and role", async () => {
    const user = setup();
    const rows = within(await openPanel(user)).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("Adaadmin@example.comAdministrator");
    expect(rows[1]).toHaveTextContent("Beabea@example.comMember");
  });

  it("AC-FR-FE-022.4: a member sees no add or remove control", async () => {
    const user = setup("member", "bea");
    const panel = await openPanel(user);
    expect(within(panel).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("add member (AC-FR-FE-022.2)", () => {
  it("offers only unassigned cards, calls R13 with assignee_email and reloads from R05", async () => {
    const user = setup();
    await user.click(within(await openPanel(user)).getByRole("button", { name: "Add member" }));
    const dialog = screen.getByRole("dialog", { name: "Add member" });
    expect(within(dialog).getAllByRole("option").map((o) => o.textContent)).toEqual(["Free"]);

    await user.type(within(dialog).getByLabelText("Member email"), "new@example.com");
    await user.click(within(dialog).getByRole("button", { name: "Add member" }));

    expect(mockApi.patch).toHaveBeenCalledWith("/cards/k4", { assignee_email: "new@example.com" });
    await waitFor(() => expect(boardReloads()).toBe(1));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps the form open with the backend message for an unknown email", async () => {
    const user = setup();
    mockApi.patch.mockRejectedValue(new ApiError("Assignee not found", 400));
    await user.click(within(await openPanel(user)).getByRole("button", { name: "Add member" }));
    const dialog = screen.getByRole("dialog", { name: "Add member" });
    await user.type(within(dialog).getByLabelText("Member email"), "no@example.com");
    await user.click(within(dialog).getByRole("button", { name: "Add member" }));

    expect(showError).toHaveBeenCalledWith("Assignee not found");
    expect(dialog).toBeInTheDocument();
    expect(boardReloads()).toBe(0);
  });

  it("with no unassigned card it explains and offers the existing add-card form", async () => {
    const user = setup("administrator", "admin", board("administrator", [card("k1", "Bea one", "bea", 1)]));
    await user.click(within(await openPanel(user)).getByRole("button", { name: "Add member" }));
    const dialog = screen.getByRole("dialog", { name: "Add member" });
    expect(dialog).toHaveTextContent("Create an unassigned card first.");
    expect(within(dialog).queryByLabelText("Member email")).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Add card" }));

    expect(screen.getByRole("dialog", { name: "Add card to Ideas" })).toBeInTheDocument();
  });
});

describe("remove member (AC-FR-FE-022.3)", () => {
  async function remove(user: User) {
    await user.click(within(await openPanel(user)).getByRole("button", { name: "Remove member Bea" }));
    const dialog = screen.getByRole("dialog", { name: "Remove this member?" });
    expect(dialog).toHaveTextContent("All of Bea's active card assignments on this board will be cleared");
    expect(dialog).toHaveTextContent("access to the board will be revoked");
    expect(mockApi.patch).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Remove member" }));
  }

  it("clears each of the member's cards in turn, without per-card warnings, then reloads", async () => {
    const user = setup();
    await remove(user);

    await waitFor(() => expect(boardReloads()).toBe(1));
    expect(mockApi.patch.mock.calls).toEqual([
      ["/cards/k1", { assignee_id: null }],
      ["/cards/k2", { assignee_id: null }],
    ]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("stops at the first failure, shows the backend message and still reloads", async () => {
    const user = setup();
    mockApi.patch.mockRejectedValue(new ApiError("Resource changed, please retry", 409));
    await remove(user);

    await waitFor(() => expect(boardReloads()).toBe(1));
    expect(mockApi.patch).toHaveBeenCalledTimes(1);
    expect(showError).toHaveBeenCalledWith("Resource changed, please retry");
  });
});

describe("assignment in the card detail (AC-FR-FE-022.4, .5)", () => {
  it("shows the assignee's name from the board members", async () => {
    const user = setup();
    expect(await openCard(user, "Cal only")).toHaveTextContent("Assignee: Cal");
  });

  it("a member can take an unassigned card and cannot pick anyone else", async () => {
    const user = setup("member", "bea");
    const dialog = await openCard(user, "Free");
    expect(within(dialog).queryByLabelText("Assign to member")).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Delete card" })).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Assign to me" }));

    expect(mockApi.patch).toHaveBeenCalledWith("/cards/k4", { assignee_id: "bea" });
  });

  it("a member gets no assignment or delete control on another member's card", async () => {
    const user = setup("member", "bea");
    const dialog = await openCard(user, "Cal only");
    const assignment = within(dialog).getByRole("region", { name: "Assignment" });
    expect(within(assignment).queryByRole("button")).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Delete card" })).not.toBeInTheDocument();
  });

  it("the administrator can pick any member", async () => {
    const user = setup();
    const dialog = await openCard(user, "Free");
    await user.selectOptions(within(dialog).getByLabelText("Assign to member"), "bea");
    await user.click(within(dialog).getByRole("button", { name: "Save assignee" }));
    expect(mockApi.patch).toHaveBeenCalledWith("/cards/k4", { assignee_id: "bea" });
  });
});

describe("access-loss warnings (AC-FR-FE-022.6)", () => {
  const only = () => board("member", [card("k3", "Cal only", "cal", 3)]);

  it("(a) warns a member before they release their last card, then sends them to the dashboard", async () => {
    const user = setup("member", "cal", only());
    const dialog = await openCard(user, "Cal only");
    await user.click(within(dialog).getByRole("button", { name: "Unassign me" }));

    const warning = screen.getByRole("dialog", { name: WARNING_TITLE });
    expect(warning).toHaveTextContent("You will lose access to the board.");
    expect(mockApi.patch).not.toHaveBeenCalled();

    mockApi.get.mockRejectedValue(new ApiError("You do not have access to this board", 403));
    await user.click(within(warning).getByRole("button", { name: "Continue" }));

    expect(mockApi.patch).toHaveBeenCalledWith("/cards/k3", { assignee_id: null });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
  });

  it.each([
    ["clears", ""],
    ["reassigns", "bea"],
  ])("(b) warns before the administrator %s a member's last card", async (_label, target) => {
    const user = setup();
    const dialog = await openCard(user, "Cal only");
    await user.selectOptions(within(dialog).getByLabelText("Assign to member"), target);
    await user.click(within(dialog).getByRole("button", { name: "Save assignee" }));

    expect(screen.getByRole("dialog", { name: WARNING_TITLE })).toHaveTextContent("Cal will lose access");
    expect(mockApi.patch).not.toHaveBeenCalled();
  });

  it("(c) the delete confirmation warns when it is the assignee's last card", async () => {
    const user = setup();
    const dialog = await openCard(user, "Cal only");
    await user.click(within(dialog).getByRole("button", { name: "Delete card" }));
    expect(screen.getByRole("dialog", { name: "Delete this card?" })).toHaveTextContent("Cal will lose access");
  });

  it("no warning while the member has another active card", async () => {
    const user = setup();
    const dialog = await openCard(user, "Bea one");
    await user.click(within(dialog).getByRole("button", { name: "Delete card" }));
    expect(screen.getByRole("dialog", { name: "Delete this card?" })).not.toHaveTextContent("lose access");
    await user.keyboard("{Escape}");

    await user.selectOptions(within(dialog).getByLabelText("Assign to member"), "");
    await user.click(within(dialog).getByRole("button", { name: "Save assignee" }));

    expect(screen.queryByRole("dialog", { name: WARNING_TITLE })).not.toBeInTheDocument();
    expect(mockApi.patch).toHaveBeenCalledWith("/cards/k1", { assignee_id: null });
  });
});
