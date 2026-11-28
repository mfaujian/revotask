import { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";

/** Shared setup. Each test creates its own user through R01, so tests are independent
 *  and no real credential is stored. */

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

export async function createUser(request: APIRequestContext): Promise<TestUser> {
  const apiBaseUrl = process.env.E2E_API_BASE_URL;
  if (!apiBaseUrl) {
    throw new Error("E2E_API_BASE_URL is required: the deployed API URL including /api.");
  }
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  // Synthetic data, clearly marked: these accounts stay in the deployed database.
  const user = {
    name: "E2E Test User (synthetic)",
    email: `e2e-${unique}@example.test`,
    password: `E2e-${unique}-pass`,
  };
  const response = await request.post(`${apiBaseUrl.replace(/\/+$/, "")}/auth/register`, { data: user });
  expect(response.status(), "R01 creates the test user").toBe(201);
  return user;
}

/**
 * Fill a password field without the value appearing in the HTML report: `fill()` writes its
 * value into the step title, and the test accounts really exist on the deployed API. The
 * native value setter plus an `input` event is what a controlled React input listens to.
 */
async function fillSecret(field: Locator, value: string): Promise<void> {
  await expect(field).toBeEditable();
  await field.evaluate((element, secret) => {
    const input = element as HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setValue.call(input, secret);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

export async function logIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await fillSecret(page.getByLabel("Password"), password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function expectDashboard(page: Page): Promise<void> {
  await expect(page).toHaveURL((url) => url.pathname === "/");
  await expect(page.getByRole("heading", { name: "Boards", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
}

/** On the login page, with the form visible and no private content. */
export async function expectLoggedOut(page: Page): Promise<void> {
  await expect(page).toHaveURL((url) => url.pathname === "/login");
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Log out" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Boards", exact: true })).toHaveCount(0);
}
