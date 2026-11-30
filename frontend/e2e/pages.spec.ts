import { expect, test } from "@playwright/test";
import { expectDashboard, expectLoggedOut, fillSecret, logIn, newUser } from "./support";

/** All six pages: reached by direct navigation, signed in where needed, with data from the API. */
test("the six pages load directly and show the account's data", async ({ page }) => {
  const user = newUser();
  const boardName = `[TEST] E2E pages ${Date.now()}`;
  const heading = (name: string) => page.getByRole("heading", { level: 1, name, exact: true });

  async function open(path: string) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page).toHaveURL((url) => url.pathname === path);
  }

  await test.step("P1 Register creates an account through the form", async () => {
    await open("/register");
    await page.getByLabel("Name").fill(user.name);
    await page.getByLabel("Email").fill(user.email);
    await fillSecret(page.getByLabel("Password"), user.password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/login");
  });

  await test.step("P2 Login shows the name and tagline and signs the new account in", async () => {
    await open("/login");
    await expect(page.getByText("RevoTask", { exact: true })).toBeVisible();
    await expect(page.getByText("Your work, organized.")).toBeVisible();
    await logIn(page, user.email, user.password);
    await expectDashboard(page);
    await expect(page.getByText("You have no boards yet")).toBeVisible();
  });

  let boardPath = "";
  await test.step("P3 Dashboard lists a new board, also after going Back to it", async () => {
    await page.getByRole("button", { name: "Create board" }).click();
    const form = page.getByRole("dialog");
    await form.getByLabel("Board name").fill(boardName);
    await form.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
    boardPath = new URL(page.url()).pathname;
    await page.goBack();
    await expect(page.getByRole("main").getByRole("link", { name: boardName })).toBeVisible();
    await open("/");
    await expect(page.getByRole("main").getByRole("link", { name: boardName })).toBeVisible();
  });

  await test.step("P4 Board Detail loads its columns", async () => {
    await open(boardPath);
    await expect(heading(boardName)).toBeVisible();
    await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Ideas", "Today's Focus", "Done"]);
  });

  await test.step("P5 My Tasks shows a card the user took", async () => {
    await page.getByRole("region", { name: "Ideas", exact: true }).getByRole("button", { name: "Add card" }).click();
    await page.getByRole("dialog").getByLabel("Title").fill("My own card");
    await page.getByRole("dialog").getByRole("button", { name: "Create card" }).click();
    await page.getByRole("button", { name: "Open details for My own card" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Assign to me" }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: "Unassign me" })).toBeVisible();

    await open("/my-tasks");
    await expect(heading("My Tasks")).toBeVisible();
    await expect(page.getByRole("region", { name: boardName }).getByRole("link", { name: "My own card" })).toBeVisible();
  });

  await test.step("P6 Profile shows the account and saves a new name", async () => {
    await open("/profile");
    const summary = page.getByRole("region", { name: "Account summary" });
    await expect(summary).toContainText(user.email);
    await expect(page.getByLabel("Name")).toHaveValue(user.name);
    await page.getByLabel("Name").fill("E2E Renamed (synthetic)");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(summary).toContainText("E2E Renamed (synthetic)");
    await page.reload();
    await expect(page.getByRole("banner")).toContainText("E2E Renamed (synthetic)");
  });

  await test.step("signed out, the protected pages redirect to Login", async () => {
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/login");
    for (const path of ["/", boardPath, "/my-tasks", "/profile"]) {
      await page.goto(path);
      await expectLoggedOut(page);
    }
  });
});
