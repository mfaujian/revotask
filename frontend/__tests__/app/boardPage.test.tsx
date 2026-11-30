/**
 * T-WEB-06: P4 page, loading and error files (FE-003, FE-010, AC-FR-FE-005.1, .3 to .5).
 */
import { readFileSync } from "fs";
import path from "path";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BoardPage from "@/app/boards/[id]/page";
import Loading from "@/app/boards/[id]/loading";
import BoardError from "@/app/boards/[id]/error";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { getServerToken, handleServerError } from "@/lib/serverAuth";

jest.mock("@/lib/apiClient", () => ({ apiClient: { get: jest.fn() } }));
jest.mock("@/lib/serverAuth", () => ({ getServerToken: jest.fn(), handleServerError: jest.fn() }));
jest.mock("@/components/BoardView", () => ({
  __esModule: true,
  default: ({ initialBoard }: { initialBoard: { name: string } }) =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot reference imports
    require("react").createElement("p", null, `BoardView ${initialBoard.name}`),
}));
const redirectMock = jest.fn((url: string): never => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
jest.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
  useRouter: () => ({ refresh: jest.fn() }),
}));

const params = Promise.resolve({ id: "b1" });

describe("app/boards/[id]/page.tsx", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getServerToken as jest.Mock).mockResolvedValue("tok");
  });

  it("AC-FR-FE-005.1: is a Server Component (no 'use client', no useAuth, no browser storage)", () => {
    const source = readFileSync(path.join(process.cwd(), "app/boards/[id]/page.tsx"), "utf8");
    expect(source).not.toMatch(/["']use client["']/);
    expect(source).not.toMatch(/useAuth/);
    expect(source).not.toMatch(/localStorage|sessionStorage/);
  });

  it("AC-FR-FE-005.1, .3: fetches R05 with the cookie token and passes the board as props", async () => {
    (apiClient.get as jest.Mock).mockResolvedValue({ id: "b1", name: "Launch" });
    render(await BoardPage({ params }));
    expect(apiClient.get).toHaveBeenCalledWith("/boards/b1", { token: "tok" });
    expect(screen.getByText("BoardView Launch")).toBeInTheDocument();
  });

  it("redirects to /login?reason=expired when there is no session token", async () => {
    (getServerToken as jest.Mock).mockResolvedValue(null);
    await expect(BoardPage({ params })).rejects.toThrow("NEXT_REDIRECT:/login?reason=expired");
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it("delegates a 401 (and other errors) to handleServerError", async () => {
    const failure = new ApiError("Token has expired", 401);
    (apiClient.get as jest.Mock).mockRejectedValue(failure);
    jest.mocked(handleServerError).mockImplementation(() => {
      throw new Error("NEXT_REDIRECT:/login?reason=expired");
    });
    await expect(BoardPage({ params })).rejects.toThrow("NEXT_REDIRECT");
    expect(handleServerError).toHaveBeenCalledWith(failure);
  });

  it("AC-FR-FE-005.4: a 403 renders the access message with a link to /", async () => {
    (apiClient.get as jest.Mock).mockRejectedValue(new ApiError("Forbidden", 403));
    render(await BoardPage({ params }));
    expect(screen.getByText("You do not have access to this board")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to boards" })).toHaveAttribute("href", "/");
    expect(handleServerError).not.toHaveBeenCalled();
  });

  it("AC-FR-FE-005.4: a 404 renders 'Board not found' with a link to /", async () => {
    (apiClient.get as jest.Mock).mockRejectedValue(new ApiError("Board not found", 404));
    render(await BoardPage({ params }));
    expect(screen.getByText("Board not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to boards" })).toHaveAttribute("href", "/");
  });
});

describe("app/boards/[id]/loading.tsx", () => {
  it("AC-FR-FE-005.5: renders a three-column skeleton", () => {
    render(<Loading />);
    expect(screen.getAllByTestId("column-skeleton")).toHaveLength(3);
    expect(screen.getByRole("status")).toHaveTextContent("Loading board");
  });
});

describe("app/boards/[id]/error.tsx", () => {
  it("renders an alert and retries through retry, which refetches the segment", async () => {
    const retry = jest.fn();
    const reset = jest.fn();
    // Next.js 16.4.6 passes both. Only retry refetches the server data.
    const props = { error: new Error("boom"), retry, reset };
    render(<BoardError {...props} />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(reset).not.toHaveBeenCalled();
  });
});
