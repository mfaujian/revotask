/** T-WEB-04: RegisterForm (P1). AC-FR-FE-002.1 to .5 (register), FE-011, FE-034, FE-036. */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RegisterForm from "@/components/RegisterForm";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { showError, showSuccess } from "@/lib/toast";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), refresh: jest.fn() }),
}));
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ token: null, logout: jest.fn() }),
}));
jest.mock("@/lib/apiClient", () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock("@/lib/toast", () => ({
  showSuccess: jest.fn(),
  showError: jest.fn(),
}));

const post = apiClient.post as jest.Mock;

async function fill(name: string, email: string, password: string) {
  const user = userEvent.setup();
  if (name) await user.type(screen.getByLabelText("Name"), name);
  if (email) await user.type(screen.getByLabelText("Email"), email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  return user;
}

describe("RegisterForm", () => {
  beforeEach(() => jest.clearAllMocks());

  it("AC-FR-FE-002.4: renders a page-presentation form with labelled fields and a password input", () => {
    render(<RegisterForm />);
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveAttribute("autocomplete", "new-password");
  });

  it("AC-FR-FE-002.1: a valid submission sends exactly one request, shows the toast and goes to /login", async () => {
    post.mockResolvedValue({ id: "u1" });
    render(<RegisterForm />);
    const user = await fill("Ana", "ana@example.com", "password1");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/login"));
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      "/auth/register",
      { name: "Ana", email: "ana@example.com", password: "password1" },
      expect.anything(),
    );
    expect(showSuccess).toHaveBeenCalledWith("Account created. Please log in.");
  });

  it("AC-FR-FE-002.2: invalid email and short password show field errors and send no request", async () => {
    render(<RegisterForm />);
    const user = await fill("Ana", "not-an-email", "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(post).not.toHaveBeenCalled();
  });

  it("FE-034: a blank name shows a field error and sends no request", async () => {
    render(<RegisterForm />);
    const user = await fill("", "ana@example.com", "password1");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Name is required.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-002.3: a 409 shows 'Email already registered' at the email field and does not navigate", async () => {
    post.mockRejectedValue(new ApiError("Email already registered", 409));
    render(<RegisterForm />);
    const user = await fill("Ana", "ana@example.com", "password1");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    const message = await screen.findByText("Email already registered");
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Email already registered");
    expect(message).toHaveAttribute("role", "alert");
    expect(mockPush).not.toHaveBeenCalled();
    expect(showSuccess).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-002.1, .5: while the request runs the form is disabled and nothing is shown optimistically", async () => {
    post.mockReturnValue(new Promise(() => undefined));
    render(<RegisterForm />);
    const user = await fill("Ana", "ana@example.com", "password1");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled());
    expect(screen.getByLabelText("Email")).toBeDisabled();
    expect(post).toHaveBeenCalledTimes(1);
    expect(showSuccess).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("FE-036, AC-FR-FE-020.1: a non-409 failure goes through useErrorHandler as a toast", async () => {
    post.mockRejectedValue(new ApiError("Boom from backend", 500));
    render(<RegisterForm />);
    const user = await fill("Ana", "ana@example.com", "password1");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(showError).toHaveBeenCalledWith("Boom from backend"));
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();
  });
});
