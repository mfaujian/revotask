import { render, screen } from "@testing-library/react";
import BaseBadge from "@/components/shared/BaseBadge";

describe("BaseBadge", () => {
  it.each(["neutral", "info", "warning", "danger", "success"] as const)(
    "AC-FR-FE-016.4 renders readable text for the %s variant",
    (variant) => {
      render(<BaseBadge variant={variant}>Overdue</BaseBadge>);
      const badge = screen.getByText("Overdue");
      expect(badge).toBeVisible();
      expect(badge).toHaveAttribute("data-variant", variant);
    },
  );

  it("AC-FR-FE-016.4 defaults to the neutral variant", () => {
    render(<BaseBadge>Low</BaseBadge>);
    expect(screen.getByText("Low")).toHaveAttribute("data-variant", "neutral");
  });

  it("AC-FR-FE-016.4 exposes an accessible label when it has no visible text", () => {
    render(<BaseBadge variant="danger" aria-label="Overdue" />);
    expect(screen.getByLabelText("Overdue")).toBeInTheDocument();
  });
});
