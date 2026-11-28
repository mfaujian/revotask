import { render, screen } from "@testing-library/react";
import EmptyState from "@/components/EmptyState";
import BaseButton from "@/components/shared/BaseButton";

describe("EmptyState", () => {
  it("AC-NFR-UX-004.3 shows a message and the primary action", () => {
    render(<EmptyState title="No ideas yet" description="Add your first idea." action={<BaseButton>Add card</BaseButton>} />);
    expect(screen.getByText("No ideas yet")).toBeInTheDocument();
    expect(screen.getByText("Add your first idea.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add card" })).toBeInTheDocument();
  });
});
