/**
 * T-WEB-05: P3 page, loading and error states (design §8.2, §8.3).
 * AC-FR-FE-004.1, .4, .5 (Server Component fetching R04, loading), AC-FR-FE-007.2 (server 401), design §8.3 (error),
 * FE-003, FE-009, FE-010, FE-037.
 */
import fs from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DashboardPage from "@/app/page";
import Loading from "@/app/loading";
import ErrorBoundary from "@/app/error";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { getServerToken, handleServerError } from "@/lib/serverAuth";

const mockRefresh = jest.fn();

jest.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  useRouter: () => ({ push: jest.fn(), refresh: mockRefresh }),
}));
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ token: "tok", user: null, logout: jest.fn() }),
}));
jest.mock("@/lib/apiClient", () => ({
  apiClient: { get: jest.fn(), post: jest.fn() },
}));
jest.mock("@/lib/serverAuth", () => ({
  getServerToken: jest.fn(),
  handleServerError: jest.fn((error: unknown): never => {
    throw error;
  }),
}));

const get = apiClient.get as jest.Mock;
const tokenMock = getServerToken as jest.Mock;
const handleMock = jest.mocked(handleServerError);

function readSource(relative: string): string {
  return fs.readFileSync(path.join(process.cwd(), relative), "utf8");
}

describe("app/page.tsx source (AC-FR-FE-004.1, FE-003, FE-009)", () => {
  const source = readSource("app/page.tsx");

  it('has no "use client" directive', () => {
    expect(source).not.toMatch(/^\s*["']use client["']/m);
  });

  it("imports no useAuth and no AuthContext", () => {
    expect(source).not.toMatch(/useAuth/);
    expect(source).not.toMatch(/AuthContext/);
  });

  it("reads no browser storage or window", () => {
    expect(source).not.toMatch(/localStorage|sessionStorage|window\.|document\./);
  });
});

describe("DashboardPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    tokenMock.mockResolvedValue("cookie-token");
  });

  it("fetches R04 through apiClient with the cookie token and renders the boards", async () => {
    get.mockResolvedValue([
      {
        id: "b1",
        name: "Sprint",
        owner_id: "u1",
        role: "member",
        created_at: "2025-01-01T00:00:00+00:00",
        updated_at: "2025-01-01T00:00:00+00:00",
      },
    ]);

    render(await DashboardPage());

    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith("/boards", { token: "cookie-token" });
    expect(screen.getByRole("heading", { level: 1, name: "Boards" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sprint/ })).toHaveAttribute("href", "/boards/b1");
    expect(screen.getByText("Member")).toBeInTheDocument();
  });

  it("renders the empty state when R04 returns no boards", async () => {
    get.mockResolvedValue([]);
    render(await DashboardPage());
    expect(screen.getByText("You have no boards yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create board" })).toBeInTheDocument();
  });

  it("passes a failed request to handleServerError (401 redirect lives there)", async () => {
    const failure = new ApiError("Token expired", 401);
    get.mockRejectedValue(failure);

    await expect(DashboardPage()).rejects.toBe(failure);
    expect(handleMock).toHaveBeenCalledWith(failure);
  });

  it("redirects to /login without calling the API when there is no session token", async () => {
    tokenMock.mockResolvedValue(null);
    await expect(DashboardPage()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(get).not.toHaveBeenCalled();
  });
});

describe("loading.tsx (FE-037)", () => {
  it("renders a busy skeleton with an accessible status", () => {
    render(<Loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading boards");
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
  });
});

describe("error.tsx (design §8.3)", () => {
  it("shows an alert with a retry control that refreshes and resets", async () => {
    const reset = jest.fn();
    render(<ErrorBoundary error={new Error("boom")} reset={reset} />);

    expect(screen.getByRole("alert")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
