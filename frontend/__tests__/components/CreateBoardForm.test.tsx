/**
 * T-WEB-05: CreateBoardForm (design §8.4, R03).
 * AC-FR-FE-006.1, .4, .5 (create-board form, one R03 request, server data used, server error toast), FE-017, FE-034, FE-039.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CreateBoardForm from "@/components/CreateBoardForm";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";

const mockPush = jest.fn();
const mockLogout = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ token: "tok", user: null, logout: mockLogout }),
}));
jest.mock("@/lib/apiClient", () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock("@/lib/toast", () => ({
  showError: jest.fn(),
  showSuccess: jest.fn(),
}));

const post = apiClient.post as jest.Mock;

async function openForm() {
  render(<CreateBoardForm triggerLabel="New board" />);
  await userEvent.click(screen.getByRole("button", { name: "New board" }));
}

describe("CreateBoardForm", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders only the trigger until it is clicked", () => {
    render(<CreateBoardForm triggerLabel="Create board" />);
    expect(screen.getByRole("button", { name: "Create board" })).toHaveAttribute("type", "button");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens an overlay dialog with a labelled field (FE-017)", async () => {
    await openForm();
    expect(screen.getByRole("dialog", { name: "Create board" })).toHaveAttribute("aria-modal", "true");
    expect(screen.getByLabelText("Board name")).toBeInTheDocument();
  });

  it("sends exactly one R03 request and navigates to the server-returned board (AC-FR-FE-006.1, .5)", async () => {
    post.mockResolvedValue({ id: "server-board-id", name: "Roadmap" });
    await openForm();

    await userEvent.type(screen.getByLabelText("Board name"), "  Roadmap  ");
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("/boards", { name: "Roadmap" }, { token: "tok" });
    expect(mockPush).toHaveBeenCalledWith("/boards/server-board-id");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows a field error and sends no request for a blank name", async () => {
    await openForm();
    await userEvent.type(screen.getByLabelText("Board name"), "   ");
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(post).not.toHaveBeenCalled();
    expect(screen.getByText("Board name is required.")).toBeInTheDocument();
    expect(screen.getByLabelText("Board name")).toHaveAttribute("aria-invalid", "true");
  });

  it("rejects a name longer than 100 characters without a request", async () => {
    await openForm();
    await userEvent.type(screen.getByLabelText("Board name"), "a".repeat(101));
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(post).not.toHaveBeenCalled();
    expect(screen.getByText("Board name must be at most 100 characters.")).toBeInTheDocument();
  });

  it("shows the backend message as a toast and does not navigate on a server error (AC-FR-FE-006.4)", async () => {
    post.mockRejectedValue(new ApiError("Board name is invalid", 400));
    await openForm();
    await userEvent.type(screen.getByLabelText("Board name"), "Roadmap");
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(showError).toHaveBeenCalledWith("Board name is invalid");
    expect(mockPush).not.toHaveBeenCalled();
    // The form stays open and usable, and nothing was added.
    expect(screen.getByRole("dialog", { name: "Create board" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create" })).toBeEnabled();
  });

  it("disables submission while the request is pending and is not optimistic (AC-FR-FE-006.5, FE-034, FE-039)", async () => {
    let resolve: (value: { id: string }) => void = () => {};
    post.mockReturnValue(new Promise((r) => (resolve = r)));
    await openForm();
    await userEvent.type(screen.getByLabelText("Board name"), "Roadmap");
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(screen.getByRole("button", { name: "Create" })).toBeDisabled();
    expect(mockPush).not.toHaveBeenCalled();

    resolve({ id: "b1" });
    await screen.findByText("New board"); // trigger still present after the dialog closes
    expect(mockPush).toHaveBeenCalledWith("/boards/b1");
  });

  it("closes with Cancel without a request", async () => {
    await openForm();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
});
