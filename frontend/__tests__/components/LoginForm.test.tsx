/** T-WEB-04: LoginForm (P2). AC-FR-FE-003.1 to .3 (login), AC-FR-FE-020.4, FE-008, FE-011, FE-034. */
import fs from "node:fs";
import path from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginForm from "@/components/LoginForm";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { showError } from "@/lib/toast";

const mockReplace = jest.fn();
const mockRefresh = jest.fn();
const mockPush = jest.fn();
const mockLogin = jest.fn();
const mockLogout = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, refresh: mockRefresh, push: mockPush }),
}));
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ token: null, login: mockLogin, logout: mockLogout }),
}));
jest.mock("@/lib/apiClient", () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock("@/lib/toast", () => ({
  showSuccess: jest.fn(),
  showError: jest.fn(),
}));

const post = apiClient.post as jest.Mock;
const result = {
  access_token: "tok-secret",
  user: { id: "u1", email: "ana@example.com", name: "Ana", created_at: "2025-01-01T00:00:00+00:00" },
};

async function submit(email: string, password: string) {
  const user = userEvent.setup();
  if (email) await user.type(screen.getByLabelText("Email"), email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Log in" }));
}

describe("LoginForm", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLogin.mockResolvedValue(undefined);
    mockLogout.mockResolvedValue(undefined);
  });

  it("shows the application name and tagline", () => {
    render(<LoginForm />);
    expect(screen.getByText("RevoTask")).toBeInTheDocument();
    expect(screen.getByText("Your work, organized.")).toBeInTheDocument();
  });

  it("FE-011: renders a page-presentation form with a password input and autocomplete", () => {
    render(<LoginForm />);
    expect(screen.getByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");
    expect(password).toHaveAttribute("autocomplete", "current-password");
  });

  it("AC-FR-FE-003.1: a valid submission sends one request, calls AuthContext.login, then replace('/') and refresh()", async () => {
    post.mockResolvedValue(result);
    render(<LoginForm />);
    await submit("ana@example.com", "password1");

    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      "/auth/login",
      { email: "ana@example.com", password: "password1" },
      expect.anything(),
    );
    expect(mockLogin).toHaveBeenCalledWith(result);
    expect(mockReplace).toHaveBeenCalledWith("/");
    expect(mockLogin.mock.invocationCallOrder[0]).toBeLessThan(mockReplace.mock.invocationCallOrder[0]);
  });

  it("AC-FR-FE-003.3: the token is absent from every navigation URL and from the rendered page", async () => {
    post.mockResolvedValue(result);
    const { container } = render(<LoginForm />);
    await submit("ana@example.com", "password1");
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());

    const urls = [...mockReplace.mock.calls, ...mockPush.mock.calls].map((call) => String(call[0]));
    expect(urls.every((url) => !url.includes("tok-secret"))).toBe(true);
    expect(container.innerHTML).not.toContain("tok-secret");
  });

  it("FE-034: invalid fields show errors and send no request", async () => {
    render(<LoginForm />);
    await submit("bad", "");
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-003.2: a 401 shows the backend message as a toast, stays on /login and does not log out", async () => {
    post.mockRejectedValue(new ApiError("Invalid email or password", 401));
    render(<LoginForm />);
    await submit("ana@example.com", "password1");

    await waitFor(() => expect(showError).toHaveBeenCalledWith("Invalid email or password"));
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockLogin).not.toHaveBeenCalled();
    expect(mockLogout).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  it("AC-FR-FE-020.4: LoginForm raises no toast itself (the shared error handler does)", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "components/LoginForm.tsx"), "utf8");
    expect(source).not.toMatch(/lib\/toast/);
    expect(source).toMatch(/handleError\(error, \{ credentialFailure: true \}\)/);
  });

  it("FE-034: the submit button is disabled while the request runs", async () => {
    post.mockReturnValue(new Promise(() => undefined));
    render(<LoginForm />);
    await submit("ana@example.com", "password1");
    await waitFor(() => expect(screen.getByRole("button", { name: "Log in" })).toBeDisabled());
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("reason=expired shows the notice and clears the stale cookie through logout()", async () => {
    render(<LoginForm reason="expired" />);
    expect(screen.getByRole("status")).toHaveTextContent("Your session expired. Please log in again.");
    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
  });

  it("without reason=expired there is no notice and no logout", () => {
    render(<LoginForm />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(mockLogout).not.toHaveBeenCalled();
  });
});
