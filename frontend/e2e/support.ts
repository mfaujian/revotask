import { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";

/** Shared setup. Each test creates its own user through R01, so tests are independent
 *  and no real credential is stored. */

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

export function apiUrl(path: string): string {
  const apiBaseUrl = process.env.E2E_API_BASE_URL;
  if (!apiBaseUrl) {
    throw new Error("E2E_API_BASE_URL is required: the deployed API URL including /api.");
  }
  return `${apiBaseUrl.replace(/\/+$/, "")}${path}`;
}

/** Synthetic data, clearly marked: these accounts stay in the deployed database. */
export function newUser(name = "E2E Test User (synthetic)"): TestUser {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return { name, email: `e2e-${unique}@example.test`, password: `E2e-${unique}-pass` };
}

export async function createUser(request: APIRequestContext, name?: string): Promise<TestUser> {
  const user = newUser(name);
  const response = await request.post(apiUrl("/auth/register"), { data: user });
  expect(response.status(), "R01 creates the test user").toBe(201);
  return user;
}

/** An API session, for setup and for reading what the server stored. */
export async function apiSession(request: APIRequestContext, user: TestUser) {
  const response = await request.post(apiUrl("/auth/login"), {
    data: { email: user.email, password: user.password },
  });
  expect(response.status(), "R02 logs the test user in").toBe(200);
  const headers = { Authorization: `Bearer ${(await response.json()).data.access_token}` };

  async function send<T>(method: "get" | "post", path: string, expected: number, data?: object): Promise<T> {
    const result = await request[method](apiUrl(path), { headers, data });
    expect(result.status(), `${method.toUpperCase()} ${path}`).toBe(expected);
    return (await result.json()).data as T;
  }

  return {
    get: <T>(path: string) => send<T>("get", path, 200),
    post: <T>(path: string, data: object) => send<T>("post", path, 201, data),
  };
}

/** Wait for the response of one API write, started before the action that sends it. */
export function apiResponse(page: Page, method: string, path: RegExp) {
  return page.waitForResponse(
    (response) => response.request().method() === method && path.test(new URL(response.url()).pathname),
  );
}

/**
 * Fill a password field without the value appearing in the HTML report: `fill()` writes its
 * value into the step title, and the test accounts really exist on the deployed API. The
 * native value setter plus an `input` event is what a controlled React input listens to.
 */
export async function fillSecret(field: Locator, value: string): Promise<void> {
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
