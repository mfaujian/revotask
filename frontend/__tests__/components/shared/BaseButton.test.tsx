import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BaseButton from "@/components/shared/BaseButton";

describe("BaseButton", () => {
  it("AC-FR-FE-016.3 renders a real button with type=button by default", () => {
    render(<BaseButton>Save</BaseButton>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.tagName).toBe("BUTTON");
    expect(button).toHaveAttribute("type", "button");
  });

  it("AC-FR-FE-016.3 allows type=submit to be set explicitly", () => {
    render(<BaseButton type="submit">Send</BaseButton>);
    expect(screen.getByRole("button", { name: "Send" })).toHaveAttribute("type", "submit");
  });

  it.each(["primary", "secondary", "destructive"] as const)(
    "AC-FR-FE-016.3 supports the %s variant",
    (variant) => {
      render(<BaseButton variant={variant}>Go</BaseButton>);
      expect(screen.getByRole("button", { name: "Go" })).toHaveAttribute("data-variant", variant);
    },
  );

  it("AC-FR-FE-016.3 defaults to the primary variant", () => {
    render(<BaseButton>Go</BaseButton>);
    expect(screen.getByRole("button", { name: "Go" })).toHaveAttribute("data-variant", "primary");
  });

  it("AC-FR-FE-016.3 loading disables the button, shows a spinner and blocks clicks", async () => {
    const onClick = jest.fn();
    render(
      <BaseButton loading onClick={onClick}>
        Save
      </BaseButton>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.getByTestId("base-button-spinner")).toBeInTheDocument();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-016.3 shows no spinner and calls onClick when not loading", async () => {
    const onClick = jest.fn();
    render(<BaseButton onClick={onClick}>Save</BaseButton>);
    expect(screen.queryByTestId("base-button-spinner")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("AC-FR-FE-016.3 forwards native props and the ref", () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <BaseButton ref={ref} aria-label="Close panel" disabled data-extra="x">
        ×
      </BaseButton>,
    );
    const button = screen.getByRole("button", { name: "Close panel" });
    expect(ref.current).toBe(button);
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("data-extra", "x");
  });

  it("AC-NFR-UX-005.2 gives the control a 44 px minimum target", () => {
    render(<BaseButton>Go</BaseButton>);
    const button = screen.getByRole("button", { name: "Go" });
    expect(button).toHaveClass("min-h-11");
    expect(button).toHaveClass("min-w-11");
  });
});
