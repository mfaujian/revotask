/**
 * T-WEB-05: BoardList (design §8.2 P3).
 * AC-FR-FE-004.2, .3 (dashboard list, empty state), AC-FR-BRD-006.1 (role badge), FE-016, FE-038.
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BoardList from "@/components/BoardList";
import type { Board } from "@/types/api";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ token: "tok", user: null, logout: jest.fn() }),
}));

function board(overrides: Partial<Board>): Board {
  return {
    id: "b1",
    name: "Sprint",
    owner_id: "u1",
    role: "administrator",
    created_at: "2025-01-01T00:00:00+00:00",
    updated_at: "2025-01-01T00:00:00+00:00",
    ...overrides,
  };
}

describe("BoardList", () => {
  it("lists each board as a link to /boards/<id>", () => {
    render(<BoardList boards={[board({ id: "b1", name: "Sprint" }), board({ id: "b2", name: "Backlog" })]} />);
    expect(screen.getByRole("link", { name: /Sprint/ })).toHaveAttribute("href", "/boards/b1");
    expect(screen.getByRole("link", { name: /Backlog/ })).toHaveAttribute("href", "/boards/b2");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("shows the viewer's role as readable badge text", () => {
    render(
      <BoardList
        boards={[
          board({ id: "b1", name: "Sprint", role: "administrator" }),
          board({ id: "b2", name: "Backlog", role: "member" }),
        ]}
      />,
    );
    const [first, second] = screen.getAllByRole("listitem");
    expect(within(first).getByText("Administrator")).toBeInTheDocument();
    expect(within(second).getByText("Member")).toBeInTheDocument();
  });

  it('shows "You have no boards yet" with a "Create board" action that opens the form', async () => {
    render(<BoardList boards={[]} />);
    expect(screen.getByText("You have no boards yet")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Create board" }));
    expect(screen.getByRole("dialog", { name: "Create board" })).toBeInTheDocument();
  });

  it("does not show the empty state when boards exist", () => {
    render(<BoardList boards={[board({})]} />);
    expect(screen.queryByText("You have no boards yet")).not.toBeInTheDocument();
  });
});
