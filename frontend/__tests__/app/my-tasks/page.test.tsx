/** T-WEB-13: P5 page (AC-FR-FE-013.2, .4, AC-FR-FE-014.1, .2, .4, X-9: Server Component, one R16 request). */
import fs from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import MyTasksPage from "@/app/my-tasks/page";
import { apiClient } from "@/lib/apiClient";
import { ApiError } from "@/lib/errors";
import { getServerToken } from "@/lib/serverAuth";
import type { CardWithBoard } from "@/types/api";

jest.mock("server-only", () => ({}));
jest.mock("@/lib/apiClient", () => ({ apiClient: { get: jest.fn() } }));
jest.mock("@/lib/serverAuth", () => ({
  getServerToken: jest.fn(),
  handleServerError: jest.fn((error: unknown): never => {
    throw error;
  }),
}));
jest.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  useRouter: () => ({ refresh: jest.fn() }),
}));

function card(overrides: Partial<CardWithBoard> & { id: string }): CardWithBoard {
  return {
    column_id: "col",
    title: overrides.id,
    description: null,
    priority: "medium",
    due_date: null,
    assignee_id: "me",
    order: 1024,
    completed_at: null,
    created_at: "2025-01-10T00:00:00+00:00",
    updated_at: "2025-01-10T00:00:00+00:00",
    board_id: "b1",
    board_name: "Board",
    column_name: "Ideas",
    ...overrides,
  };
}

describe("/my-tasks page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getServerToken as jest.Mock).mockResolvedValue("tok");
  });

  it("AC-FR-FE-013.4: makes exactly one cards request, with assignee=me and the cookie token", async () => {
    (apiClient.get as jest.Mock).mockResolvedValue([card({ id: "a" })]);
    render(await MyTasksPage());
    expect(apiClient.get).toHaveBeenCalledTimes(1);
    expect(apiClient.get).toHaveBeenCalledWith("/cards?assignee=me", { token: "tok" });
  });

  it("AC-FR-FE-014.1: renders exactly one Next Up spotlight and the grouped list", async () => {
    (apiClient.get as jest.Mock).mockResolvedValue([
      card({ id: "a", title: "Later", due_date: "2025-07-01T12:00:00+00:00" }),
      card({ id: "b", title: "Sooner", due_date: "2025-06-01T12:00:00+00:00" }),
    ]);
    render(await MyTasksPage());
    expect(screen.getAllByRole("heading", { name: "Next Up" })).toHaveLength(1);
    const spotlight = screen.getByRole("heading", { name: "Next Up" }).closest("section") as HTMLElement;
    expect(spotlight).toHaveTextContent("Sooner");
    expect(spotlight).not.toHaveTextContent("Later");
    expect(screen.getByRole("heading", { name: "Board" })).toBeInTheDocument();
  });

  it("AC-FR-FE-013.2: shows the empty state and no Next Up block without cards", async () => {
    (apiClient.get as jest.Mock).mockResolvedValue([]);
    render(await MyTasksPage());
    expect(screen.getByText("No cards are assigned to you")).toBeInTheDocument();
    expect(screen.queryByText("No open tasks")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Next Up" })).not.toBeInTheDocument();
  });

  it("AC-FR-FE-014.2: shows 'No open tasks' and keeps the list when every card is completed", async () => {
    (apiClient.get as jest.Mock).mockResolvedValue([card({ id: "a", completed_at: "2025-03-01T00:00:00+00:00" })]);
    render(await MyTasksPage());
    expect(screen.queryByRole("heading", { name: "Next Up" })).not.toBeInTheDocument();
    expect(screen.getByText("No open tasks")).toBeInTheDocument();
    // The completed card stays listed, and the page does not claim nothing is assigned.
    expect(screen.getByRole("link", { name: "a" })).toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.queryByText("No cards are assigned to you")).not.toBeInTheDocument();
  });

  it("AC-FR-FE-014.4: each load recomputes Next Up from the response", async () => {
    const spotlight = () => screen.getByRole("heading", { name: "Next Up" }).closest("section") as HTMLElement;
    (apiClient.get as jest.Mock).mockResolvedValueOnce([card({ id: "a", title: "First choice" })]);
    const first = render(await MyTasksPage());
    expect(spotlight()).toHaveTextContent("First choice");
    first.unmount();

    (apiClient.get as jest.Mock).mockResolvedValueOnce([card({ id: "b", title: "Second choice" })]);
    render(await MyTasksPage());
    expect(spotlight()).toHaveTextContent("Second choice");
    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it("redirects to /login?reason=expired without a session token, with no request", async () => {
    (getServerToken as jest.Mock).mockResolvedValue(null);
    await expect(MyTasksPage()).rejects.toThrow("NEXT_REDIRECT:/login?reason=expired");
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it("passes API failures to handleServerError", async () => {
    const failure = new ApiError("Token has expired", 401);
    (apiClient.get as jest.Mock).mockRejectedValue(failure);
    await expect(MyTasksPage()).rejects.toBe(failure);
  });

  it("X-9 page and loading files have no 'use client' directive and the page never uses fetch", () => {
    const dir = path.join(__dirname, "../../../app/my-tasks");
    for (const file of ["page.tsx", "loading.tsx"]) {
      const source = fs.readFileSync(path.join(dir, file), "utf8");
      expect(source).not.toMatch(/["']use client["']/);
    }
    expect(fs.readFileSync(path.join(dir, "page.tsx"), "utf8")).not.toMatch(/\bfetch\(/);
  });
});
