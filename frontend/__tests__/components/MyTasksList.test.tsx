/** T-WEB-13: MyTasksList and NextUpSpotlight (AC-FR-FE-013.1, AC-FR-FE-014.1, design §8.12). */
import { render, screen, within } from "@testing-library/react";
import CardItem from "@/components/CardItem";
import MyTasksList from "@/components/MyTasksList";
import NextUpSpotlight from "@/components/NextUpSpotlight";
import { formatDueDate } from "@/components/DueDate";
import type { CardWithBoard } from "@/types/api";

function card(overrides: Partial<CardWithBoard> & { id: string }): CardWithBoard {
  return {
    column_id: "col",
    title: overrides.id,
    description: null,
    priority: "medium",
    due_date: null,
    assignee_id: "me",
    order: 1024,
    completed_at: null,
    created_at: "2025-01-10T00:00:00+00:00",
    updated_at: "2025-01-10T00:00:00+00:00",
    board_id: "b1",
    board_name: "Board",
    column_name: "Ideas",
    ...overrides,
  };
}

describe("MyTasksList", () => {
  const cards = [
    card({ id: "z1", title: "Zed task", board_id: "bz", board_name: "Zeta" }),
    card({ id: "a1", title: "Low task", board_id: "ba", board_name: "Alpha", priority: "low" }),
    card({ id: "a2", title: "High task", board_id: "ba", board_name: "Alpha", priority: "high" }),
    card({
      id: "a3",
      title: "Finished task",
      board_id: "ba",
      board_name: "Alpha",
      priority: "low",
      created_at: "2025-02-01T00:00:00+00:00",
      completed_at: "2025-03-01T00:00:00+00:00",
    }),
  ];

  it("AC-FR-FE-013.1 groups cards by board name in ascending order", () => {
    render(<MyTasksList cards={cards} />);
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(["Alpha", "Zeta"]);
    const alpha = screen.getByRole("region", { name: "Alpha" });
    expect(within(alpha).getAllByRole("listitem")).toHaveLength(3);
    expect(within(screen.getByRole("region", { name: "Zeta" })).getAllByRole("listitem")).toHaveLength(1);
  });

  it("design §8.12: orders cards inside a group by Next Up ranking", () => {
    render(<MyTasksList cards={cards} />);
    const alpha = screen.getByRole("region", { name: "Alpha" });
    const titles = within(alpha)
      .getAllByRole("link")
      .map((l) => l.textContent);
    expect(titles).toEqual(["High task", "Low task", "Finished task"]);
  });

  it("design §8.12: links each card to its board", () => {
    render(<MyTasksList cards={cards} />);
    expect(screen.getByRole("link", { name: "Zed task" })).toHaveAttribute("href", "/boards/bz");
    expect(screen.getByRole("link", { name: "High task" })).toHaveAttribute("href", "/boards/ba");
  });

  it("design §8.12: shows a Completed badge only for completed cards", () => {
    render(<MyTasksList cards={cards} />);
    expect(screen.getAllByText("Completed")).toHaveLength(1);
    const item = screen.getByRole("link", { name: "Finished task" }).closest("li") as HTMLElement;
    expect(within(item).getByText("Completed")).toBeInTheDocument();
  });
});

describe("priority badges match Board Detail (FE-016)", () => {
  it.each([
    ["high", "Priority: High", "danger"],
    ["medium", "Priority: Medium", "info"],
    ["low", "Priority: Low", "neutral"],
  ] as const)("shows %s with the same text and variant as CardItem", (priority, text, variant) => {
    const task = card({ id: "p", priority });
    render(
      <>
        <MyTasksList cards={[task]} />
        <CardItem card={task} onOpen={jest.fn()} />
      </>,
    );
    const badges = screen.getAllByText(text);
    expect(badges).toHaveLength(2);
    for (const badge of badges) {
      expect(badge).toHaveAttribute("data-variant", variant);
    }
  });
});

describe("NextUpSpotlight", () => {
  it("AC-FR-FE-014.1: shows one card with title, board, priority and due date", () => {
    render(
      <NextUpSpotlight
        card={card({ id: "x", title: "Ship it", board_id: "bx", board_name: "Launch", priority: "high", due_date: "2025-06-01T12:00:00+00:00" })}
      />,
    );
    expect(screen.getByRole("heading", { name: "Next Up" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ship it" })).toHaveAttribute("href", "/boards/bx");
    expect(screen.getByText("Priority: High")).toHaveAttribute("data-variant", "danger");
    expect(screen.getByText(/Launch/)).toBeInTheDocument();
    const due = screen.getByText(formatDueDate("2025-06-01T12:00:00+00:00"), { normalizer: (text) => text });
    expect(due).toHaveAttribute("dateTime", "2025-06-01T12:00:00+00:00");
  });
});
