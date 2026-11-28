/** T-INT-01, V-012: P6 never shows to a session the server rejects (FE-012, AC-FR-FE-001.2). */
import { render, screen } from "@testing-library/react";
import ProfilePage from "@/app/profile/page";
import { getCurrentUser } from "@/lib/serverAuth";

jest.mock("@/lib/serverAuth", () => ({ getCurrentUser: jest.fn() }));
jest.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
jest.mock("@/components/ProfileForm", () => ({ __esModule: true, default: () => <p>ProfileForm</p> }));

describe("app/profile/page.tsx", () => {
  it("redirects to /login?reason=expired when the server has no valid session", async () => {
    jest.mocked(getCurrentUser).mockResolvedValue(null);
    await expect(ProfilePage()).rejects.toThrow("NEXT_REDIRECT:/login?reason=expired");
  });

  it("renders the form for a valid session", async () => {
    jest.mocked(getCurrentUser).mockResolvedValue({
      token: "t",
      user: { id: "u1", email: "a@example.com", name: "Ana", created_at: "2025-01-01T00:00:00+00:00" },
    });
    render(await ProfilePage());
    expect(screen.getByText("ProfileForm")).toBeInTheDocument();
  });
});
