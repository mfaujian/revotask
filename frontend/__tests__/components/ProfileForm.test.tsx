/** T-WEB-04: ProfileForm (P6). AC-FR-FE-015.1 to .4 (profile), FE-034, FE-036. */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProfileForm from "@/components/ProfileForm";
import { initials } from "@/lib/initials";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { showSuccess } from "@/lib/toast";

const mockSetUser = jest.fn();
const mockCurrentUser = { id: "u1", email: "ana@example.com", name: "Ana", created_at: "2025-01-01T00:00:00+00:00" };
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ user: mockCurrentUser, token: "tok", setUser: mockSetUser, logout: jest.fn() }),
}));
jest.mock("@/lib/apiClient", () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock("@/lib/toast", () => ({
  showSuccess: jest.fn(),
  showError: jest.fn(),
}));

const patch = apiClient.patch as jest.Mock;

describe("ProfileForm", () => {
  beforeEach(() => jest.clearAllMocks());

  it("AC-FR-FE-015.1, .4: is pre-populated from AuthContext and has no password control", () => {
    render(<ProfileForm />);
    expect(screen.getByRole("heading", { name: "Your profile" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Ana");
    expect(screen.getByLabelText("Email")).toHaveValue("ana@example.com");
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
  });

  it.each([
    ["Ana", "A"],
    ["ana maria lopez", "AL"],
    ["Demo Owner (synthetic)", "DO"],
    ["Émile 2", "É2"],
    ["***", "*"],
  ])("builds the avatar initials of %s from words that start with a letter or digit", (name, expected) => {
    expect(initials(name)).toBe(expected);
  });

  it("shows who is signed in: initials, name, email and membership month", () => {
    render(<ProfileForm />);
    const summary = screen.getByRole("region", { name: "Account summary" });
    expect(summary).toHaveTextContent("A");
    expect(summary).toHaveTextContent("Ana");
    expect(summary).toHaveTextContent("ana@example.com");
    expect(summary).toHaveTextContent("Member since January 2025");
  });

  it("AC-FR-FE-015.2: sends only the changed field, calls setUser with the server response", async () => {
    const updated = { ...mockCurrentUser, name: "Ana Maria" };
    patch.mockResolvedValue(updated);
    render(<ProfileForm />);
    const user = userEvent.setup();
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Ana Maria");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(mockSetUser).toHaveBeenCalledWith(updated));
    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch).toHaveBeenCalledWith("/users/me", { name: "Ana Maria" }, expect.anything());
    expect(showSuccess).toHaveBeenCalled();
  });

  it("AC-FR-FE-015.2: sends both fields when both changed", async () => {
    patch.mockResolvedValue({ ...mockCurrentUser, name: "B", email: "b@example.com" });
    render(<ProfileForm />);
    const user = userEvent.setup();
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "B");
    await user.clear(screen.getByLabelText("Email"));
    await user.type(screen.getByLabelText("Email"), "b@example.com");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(patch).toHaveBeenCalledWith("/users/me", { name: "B", email: "b@example.com" }, expect.anything());
  });

  it("AC-FR-FE-015.3: a 409 shows the backend message at the email field", async () => {
    patch.mockRejectedValue(new ApiError("Email already registered", 409));
    render(<ProfileForm />);
    const user = userEvent.setup();
    await user.clear(screen.getByLabelText("Email"));
    await user.type(screen.getByLabelText("Email"), "taken@example.com");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await screen.findByText("Email already registered");
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Email already registered");
    expect(mockSetUser).not.toHaveBeenCalled();
  });

  it("FE-034: invalid input and an unchanged form send no request", async () => {
    render(<ProfileForm />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("No changes to save.")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Email"));
    await user.type(screen.getByLabelText("Email"), "nope");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(patch).not.toHaveBeenCalled();
  });

  it("FE-034: the submit button is disabled while the request runs", async () => {
    patch.mockReturnValue(new Promise(() => undefined));
    render(<ProfileForm />);
    const user = userEvent.setup();
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "New");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled());
    expect(patch).toHaveBeenCalledTimes(1);
  });
});
