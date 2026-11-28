import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ErrorState from "@/components/ErrorState";

describe("ErrorState", () => {
  it("NFR-UX-003 (aria-live status) announces the message as an alert and offers retry", async () => {
    const onRetry = jest.fn();
    render(<ErrorState message="Could not load boards." onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load boards.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows no retry button without a handler", () => {
    render(<ErrorState message="Not found." />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
