import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BaseModal from "@/components/shared/BaseModal";

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open card
      </button>
      <BaseModal open={open} title="Card detail" onClose={() => setOpen(false)}>
        <input aria-label="First field" />
        <button type="button">Last action</button>
      </BaseModal>
    </div>
  );
}

describe("BaseModal overlay", () => {
  afterEach(() => {
    document.body.style.overflow = "";
  });

  it("AC-NFR-UX-001.1 has dialog role, aria-modal and an accessible name from its title", () => {
    render(
      <BaseModal title="Add card" onClose={() => {}}>
        <p>Body</p>
      </BaseModal>,
    );
    const dialog = screen.getByRole("dialog", { name: "Add card" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("heading", { name: "Add card" })).toBeInTheDocument();
  });

  it("(FE-017) renders nothing when open is false", () => {
    render(
      <BaseModal open={false} title="Hidden" onClose={() => {}}>
        <p>Body</p>
      </BaseModal>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("AC-NFR-UX-001.2 moves focus into the dialog when it opens", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Open card" }));
    expect(screen.getByLabelText("First field")).toHaveFocus();
  });

  it("AC-NFR-UX-001.2 traps focus with Tab and Shift+Tab", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Open card" }));
    const dialog = screen.getByRole("dialog");
    const close = screen.getByRole("button", { name: "Close" });
    const last = screen.getByRole("button", { name: "Last action" });

    expect(screen.getByLabelText("First field")).toHaveFocus();
    await user.tab();
    expect(last).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus(); // wraps to the first focusable (close control)
    await user.tab({ shift: true });
    expect(last).toHaveFocus(); // wraps backwards
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    expect(screen.getByRole("button", { name: "Open card" })).not.toHaveFocus();
  });

  it("AC-NFR-UX-001.3 closes on Escape and restores focus to the opener", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open card" });
    await user.click(opener);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("AC-NFR-UX-001.3 closes through the visible close control and restores focus", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open card" });
    await user.click(opener);
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("AC-NFR-UX-001.4 locks body scroll while open and unlocks on close", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(document.body.style.overflow).toBe("");
    await user.click(screen.getByRole("button", { name: "Open card" }));
    expect(document.body.style.overflow).toBe("hidden");
    await user.keyboard("{Escape}");
    expect(document.body.style.overflow).toBe("");
  });

  it("AC-NFR-UX-001.4 unlocks body scroll when unmounted while open", () => {
    const { unmount } = render(
      <BaseModal title="Add card" onClose={() => {}}>
        <p>Body</p>
      </BaseModal>,
    );
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("");
  });
});

describe("stacked overlay dialogs", () => {
  it("AC-NFR-UX-001.2, .3: only the top dialog handles Escape and holds focus", async () => {
    const user = userEvent.setup();
    const closeOuter = jest.fn();
    function Stacked() {
      const [inner, setInner] = useState(false);
      return (
        <>
          <BaseModal title="Outer" onClose={closeOuter}>
            <button type="button" onClick={() => setInner(true)}>Open inner</button>
          </BaseModal>
          <BaseModal title="Inner" open={inner} onClose={() => setInner(false)}>
            <button type="button">Inner action</button>
          </BaseModal>
        </>
      );
    }
    render(<Stacked />);
    await user.click(screen.getByRole("button", { name: "Open inner" }));
    const inner = screen.getByRole("dialog", { name: "Inner" });
    for (let i = 0; i < 4; i += 1) {
      await user.tab();
      expect(inner).toContainElement(document.activeElement as HTMLElement);
    }

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "Inner" })).not.toBeInTheDocument();
    expect(closeOuter).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Open inner" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(closeOuter).toHaveBeenCalledTimes(1);
  });
});

describe("BaseModal page presentation", () => {
  it("design §8.5.1 (page presentation) has no dialog semantics, no close control and keeps a heading", () => {
    render(
      <BaseModal presentation="page" title="Log in">
        <label>
          Email
          <input />
        </label>
      </BaseModal>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.querySelector("[aria-modal]")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Log in" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Log in" })).toBeInTheDocument();
  });

  it("design §8.5.1 (page presentation) does not lock scroll, steal focus or react to Escape", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <button type="button">Outside</button>
        <BaseModal presentation="page" title="Log in">
          <input aria-label="Email" />
        </BaseModal>
      </div>,
    );
    expect(document.body.style.overflow).toBe("");
    expect(document.body).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("heading", { name: "Log in" })).toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole("button", { name: "Outside" })).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText("Email")).toHaveFocus();
    await user.tab(); // leaves the content, not trapped
    expect(screen.getByLabelText("Email")).not.toHaveFocus();
  });
});
