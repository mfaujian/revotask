import { expect, test } from "@playwright/test";
import { createUser, expectDashboard, expectLoggedOut, logIn } from "./support";

/** The four authentication scenarios of design §11.4 (NFR-TD-005). */
test.describe("Authentication", () => {
  // FR-FE-003, FR-FE-004
  test("AUTH-1 successful login redirects to the Dashboard", async ({ page, request }) => {
    const user = await createUser(request);

    await logIn(page, user.email, user.password);

    await expectDashboard(page);
  });

  // FR-AUTH-002, AC-FR-FE-003.2
  test("AUTH-2 invalid credentials display an error", async ({ page, request }) => {
    const user = await createUser(request);

    await logIn(page, user.email, "not-the-password");

    await expect(page.getByText("Invalid email or password")).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === "/login");
  });

  // FR-FE-001, AC-FR-FE-001.2
  test("AUTH-3 an unauthenticated user is redirected to Login", async ({ page }) => {
    for (const path of ["/", "/boards/00000000-0000-4000-8000-000000000001", "/my-tasks", "/profile"]) {
      await page.goto(path);
      await expectLoggedOut(page);
    }
  });

  // FR-FE-001, FR-FE-003
  test("AUTH-4 after logout a protected page redirects to Login", async ({ page, request }) => {
    const user = await createUser(request);
    await logIn(page, user.email, user.password);
    await expectDashboard(page);

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/login");

    for (const path of ["/", "/profile"]) {
      await page.goto(path);
      await expectLoggedOut(page);
    }
  });
});
