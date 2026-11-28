/**
 * T-WEB-15: network failures on login, board load and card creation (AC-NFR-REL-003.1).
 * Client requests raise a toast. A Server Component cannot toast, so a failed board load is
 * the route's error state with a retry (design §8.3).
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BoardPage from "@/app/boards/[id]/page";
import BoardError from "@/app/boards/[id]/error";
import BoardView from "@/components/BoardView";
import LoginForm from "@/components/LoginForm";
import { apiClient } from "@/lib/apiClient";
import { ApiError, NETWORK_ERROR_MESSAGE } from "@/lib/errors";
import { handleServerError } from "@/lib/serverAuth";
import { showError } from "@/lib/toast";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
  redirect: jest.fn(),
}));
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ token: null, user: null, login: jest.fn(), logout: jest.fn() }),
}));
jest.mock("@/lib/apiClient", () => ({ apiClient: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));
jest.mock("@/lib/serverAuth", () => ({
  getServerToken: jest.fn().mockResolvedValue("tok"),
  handleServerError: jest.fn((error: unknown): never => {
    throw error;
  }),
}));
jest.mock("@/lib/toast", () => ({ showError: jest.fn(), showSuccess: jest.fn() }));

const offline = () => new ApiError(NETWORK_ERROR_MESSAGE, 0);

describe("network failures", () => {
  beforeEach(() => jest.clearAllMocks());

  it("login: shows a toast and the form is usable again", async () => {
    jest.mocked(apiClient.post).mockRejectedValue(offline());
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText("Email"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(showError).toHaveBeenCalledWith(NETWORK_ERROR_MESSAGE);
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  it("board load: the failure reaches the route error state, which offers a retry", async () => {
    const failure = offline();
    jest.mocked(apiClient.get).mockRejectedValue(failure);
    await expect(BoardPage({ params: Promise.resolve({ id: "b1" }) })).rejects.toBe(failure);
    expect(handleServerError).toHaveBeenCalledWith(failure);

    render(<BoardError error={failure} retry={jest.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("The board could not be loaded.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  });

  it("card creation: shows a toast, keeps the form usable and adds nothing", async () => {
    jest.mocked(apiClient.post).mockRejectedValue(offline());
    const stamp = "2025-01-01T00:00:00+00:00";
    const user = userEvent.setup();
    render(
      <BoardView
        initialBoard={{
          id: "b1", name: "Launch", owner_id: "u1", role: "member", created_at: stamp, updated_at: stamp, members: [],
          columns: [{ id: "c1", board_id: "b1", name: "Ideas", order: 1, created_at: stamp, updated_at: stamp, cards: [] }],
        }}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Add card" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Title"), "Offline card");
    await user.click(within(dialog).getByRole("button", { name: "Create card" }));

    expect(showError).toHaveBeenCalledWith(NETWORK_ERROR_MESSAGE);
    expect(within(dialog).getByRole("button", { name: "Create card" })).toBeEnabled();
    expect(screen.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
  });
});
