/** T-WEB-06: CardItem indicators (FE-016, FE-042, AC-FR-FE-021.1 to .3). */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CardItem from "@/components/CardItem";
import { formatDueDate } from "@/components/DueDate";
import type { Card } from "@/types/api";

const STAMP = "2025-01-01T00:00:00+00:00";

function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: "k1",
    column_id: "c1",
    title: "Write spec",
    description: null,
    priority: "medium",
    due_date: null,
    assignee_id: null,
    order: 1024,
    completed_at: null,
    created_at: STAMP,
    updated_at: STAMP,
    ...overrides,
  };
}

describe("CardItem", () => {
  it.each([
    ["low", "Priority: Low"],
    ["medium", "Priority: Medium"],
    ["high", "Priority: High"],
  ] as const)("AC-FR-FE-021.1: shows a text priority badge for %s", (priority, text) => {
    render(<CardItem card={makeCard({ priority })} onOpen={jest.fn()} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it("AC-FR-FE-021.2: shows 'Overdue' when due_date is before the current UTC time", () => {
    render(<CardItem card={makeCard({ due_date: "2020-01-01T00:00:00+00:00" })} onOpen={jest.fn()} />);
    expect(screen.getByText("Overdue")).toBeInTheDocument();
  });

  it("AC-FR-FE-021.2: displays the due date in local time", () => {
    const due = "2020-01-01T20:30:00+00:00";
    const { container } = render(<CardItem card={makeCard({ due_date: due })} onOpen={jest.fn()} />);
    const time = container.querySelector("time");
    expect(time).toHaveAttribute("dateTime", due);
    expect(time?.textContent).toBe(formatDueDate(due));
  });

  it("AC-FR-FE-021.3: no 'Overdue' for a future due date or no due date", () => {
    const { rerender } = render(
      <CardItem card={makeCard({ due_date: "2999-01-01T00:00:00+00:00" })} onOpen={jest.fn()} />,
    );
    expect(screen.queryByText("Overdue")).not.toBeInTheDocument();
    expect(screen.getByText(/^Due/)).toBeInTheDocument();
    rerender(<CardItem card={makeCard()} onOpen={jest.fn()} />);
    expect(screen.queryByText("Overdue")).not.toBeInTheDocument();
    expect(screen.queryByText(/^Due/)).not.toBeInTheDocument();
  });

  it("FE-042: shows 'Completed' only when completed_at is set", () => {
    const { rerender } = render(<CardItem card={makeCard()} onOpen={jest.fn()} />);
    expect(screen.queryByText("Completed")).not.toBeInTheDocument();
    rerender(<CardItem card={makeCard({ completed_at: STAMP })} onOpen={jest.fn()} />);
    expect(screen.getByText("Completed")).toBeInTheDocument();
  });

  it("AC-FR-FE-005.3, T-WEB-06 scope: the details button opens the card through onOpen", async () => {
    const onOpen = jest.fn();
    const card = makeCard();
    render(<CardItem card={card} onOpen={onOpen} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Open details for Write spec" }));
    expect(onOpen).toHaveBeenCalledWith(card);
  });
});
