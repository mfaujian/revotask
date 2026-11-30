/** T-WEB-12: NotificationBell (design §8.13, FE-032, AC-FR-NTF-006.1 to .6, AC-NFR-UX-004.3). */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NotificationBell from "@/components/NotificationBell";
import { useNotifications } from "@/hooks/useNotifications";
import type { Notification } from "@/types/api";

const mockPush = jest.fn();
const markAsRead = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/hooks/useNotifications", () => ({ useNotifications: jest.fn() }));

function items(count: number): Notification[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `n${index}`,
    type: "card_assigned",
    message: `Message ${index}`,
    card_id: "k1",
    board_id: `board-${index}`,
    is_read: index > 0,
    created_at: "2025-01-01T00:00:00+00:00",
  }));
}

function setup(unreadCount: number | null, notifications: Notification[] | null = []) {
  jest.mocked(useNotifications).mockReturnValue({ notifications, unreadCount, markAsRead });
  return render(<NotificationBell />);
}

describe("NotificationBell", () => {
  beforeEach(() => jest.clearAllMocks());

  it("AC-FR-NTF-006.1: shows no badge for a count of 0", () => {
    const { container } = setup(0);
    expect(screen.getByRole("button", { name: "Notifications, 0 unread" })).toBeInTheDocument();
    expect(container.querySelector("[data-variant='danger']")).toBeNull();
  });

  it("design §8.3: shows no badge and no count before the first poll returns", () => {
    const { container } = setup(null, null);
    expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument();
    expect(container.querySelector("[data-variant='danger']")).toBeNull();
  });

  it("shows a decorative bell icon inside the named button", () => {
    setup(0);
    const icon = within(screen.getByRole("button", { name: "Notifications, 0 unread" })).getByTestId("notification-bell-icon");
    expect(icon).toHaveAttribute("aria-hidden", "true");
  });

  it("AC-FR-NTF-006.2: labels a count of 3 and shows it", () => {
    setup(3);
    expect(screen.getByRole("button", { name: "Notifications, 3 unread" })).toHaveTextContent("3");
  });

  it("AC-FR-NTF-006.3, .4: shows 9+ and states 27 even with ten loaded items", () => {
    setup(27, items(10));
    const bell = screen.getByRole("button", { name: "Notifications, 27 unread" });
    expect(within(bell).getByText("9+")).toBeInTheDocument();
  });

  it("AC-FR-NTF-006.5: is a keyboard-focusable button that toggles a non-modal panel", async () => {
    const user = userEvent.setup();
    setup(1, items(1));
    await user.tab();
    const bell = screen.getByRole("button", { name: "Notifications, 1 unread" });
    expect(bell).toHaveFocus();
    expect(bell.tagName).toBe("BUTTON");
    expect(bell).toHaveAttribute("aria-expanded", "false");

    await user.keyboard("{Enter}");
    expect(bell).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("region", { name: "Notification list" })).toHaveTextContent("Message 0");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("AC-NFR-UX-004.3: shows 'No notifications' when the list is empty", async () => {
    setup(0, []);
    await userEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    expect(screen.getByText("No notifications")).toBeInTheDocument();
  });

  it("AC-FR-NTF-006.6: selecting a notification marks it read and opens its board", async () => {
    setup(1, items(2));
    await userEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    const unread = screen.getByRole("button", { name: /Message 0/ });
    expect(unread).toHaveTextContent("Unread");
    expect(screen.getByRole("button", { name: /Message 1/ })).not.toHaveTextContent("Unread");

    await userEvent.click(unread);
    expect(markAsRead).toHaveBeenCalledWith("n0");
    expect(mockPush).toHaveBeenCalledWith("/boards/board-0");
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
