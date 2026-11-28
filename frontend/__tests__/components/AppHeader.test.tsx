/** T-WEB-03: AppHeader (design §8.2, §8.4; accessible name "Log out" per design §11.4). */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AppHeader from "@/components/AppHeader";

const logout = jest.fn();
const mockGet = jest.fn();
const mockApi = { get: mockGet, post: jest.fn(), patch: jest.fn(), delete: jest.fn() };
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => mockApi }));
let mockUser: { id: string; name: string; email: string; created_at: string } | null = null;

jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, token: mockUser ? "tok" : null, logout }),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

describe("AppHeader", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = null;
    // Stays pending, so tests that are not about notifications get no late state update.
    mockGet.mockReturnValue(new Promise(() => undefined));
  });

  it("renders nothing for a visitor", () => {
    const { container } = render(<AppHeader />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it("T-WEB-12, AC-FR-NTF-005.3: polling starts with a user and stops at logout", async () => {
    jest.useFakeTimers();
    try {
      mockUser = { id: "u1", name: "Ana", email: "a@example.com", created_at: "2025-01-01T00:00:00+00:00" };
      mockGet.mockResolvedValue({ items: [], page: 1, per_page: 10, has_next: false, unread_count: 3 });
      const view = render(<AppHeader />);
      await act(() => jest.advanceTimersByTimeAsync(0));
      expect(screen.getByRole("button", { name: "Notifications, 3 unread" })).toBeInTheDocument();
      expect(mockGet).toHaveBeenCalledTimes(1);

      mockUser = null;
      view.rerender(<AppHeader />);
      await act(() => jest.advanceTimersByTimeAsync(90_000));
      expect(mockGet).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("button", { name: /Notifications/ })).not.toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  describe("for a user", () => {
    beforeEach(() => {
      mockUser = { id: "u1", name: "Ana", email: "a@example.com", created_at: "2025-01-01T00:00:00+00:00" };
    });

    it("links to /, /my-tasks and /profile inside a labelled navigation", () => {
      render(<AppHeader />);
      const nav = screen.getByRole("navigation", { name: "Main" });
      expect(nav).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Boards" })).toHaveAttribute("href", "/");
      expect(screen.getByRole("link", { name: "My tasks" })).toHaveAttribute("href", "/my-tasks");
      expect(screen.getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile");
    });

    it("shows the user's name", () => {
      render(<AppHeader />);
      expect(screen.getByText("Ana")).toBeInTheDocument();
    });

    it('calls logout() when "Log out" is clicked', async () => {
      render(<AppHeader />);
      await userEvent.click(screen.getByRole("button", { name: "Log out" }));
      expect(logout).toHaveBeenCalledTimes(1);
    });

    it('"Log out" is a non-submitting button', () => {
      render(<AppHeader />);
      expect(screen.getByRole("button", { name: "Log out" })).toHaveAttribute("type", "button");
    });

    // T-WEB-05: create-board entry point on every authenticated page (design §8.4), X-14 (binding accessible name).
    it('shows a "New board" button that opens the create-board dialog', async () => {
      render(<AppHeader />);
      const button = screen.getByRole("button", { name: "New board" });
      expect(button).toHaveAttribute("type", "button");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await userEvent.click(button);
      expect(screen.getByRole("dialog", { name: "Create board" })).toBeInTheDocument();
    });

    it('keeps "New board" available alongside the existing navigation and "Log out"', () => {
      render(<AppHeader />);
      expect(screen.getByRole("link", { name: "Boards" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "New board" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
    });
  });
});
