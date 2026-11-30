import { expect, test, type Page } from "@playwright/test";
import { apiResponse, apiSession, createUser, expectDashboard, logIn } from "./support";

interface StoredBoard {
  columns: { id: string; name: string; cards: { id: string; title: string; order: number }[] }[];
}

/**
 * The eight-step Kanban workflow of design §11.4 (NFR-TD-006). Cards are moved with
 * locator.dragTo, which drives native HTML5 drag-and-drop in Chromium (confirmation C-6).
 */

const column = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const cardTitle = (page: Page, columnName: string, title: string) =>
  column(page, columnName).getByRole("heading", { level: 3, name: title, exact: true });
const card = (page: Page, title: string) =>
  page.getByRole("article").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
const dialog = (page: Page) => page.getByRole("dialog");

/** Drag a card and wait until the server saved the move, so a reload cannot cancel it. */
async function dragCard(page: Page, title: string, columnName: string) {
  const saved = apiResponse(page, "PATCH", /\/api\/cards\/[^/]+\/position$/);
  await card(page, title).dragTo(column(page, columnName));
  const response = await saved;
  expect(response.status()).toBe(200);
  return (await response.json()).data as { id: string; column_id: string; order: number };
}

async function addCard(page: Page, columnName: string, title: string, priority = "medium"): Promise<void> {
  await column(page, columnName).getByRole("button", { name: "Add card" }).click();
  await dialog(page).getByLabel("Title").fill(title);
  await dialog(page).getByLabel("Priority").selectOption(priority);
  await dialog(page).getByRole("button", { name: "Create card" }).click();
  await expect(cardTitle(page, columnName, title)).toBeVisible();
}

test("Kanban workflow", async ({ page, request }) => {
  const nativeDialogs: string[] = [];
  page.on("dialog", async (raised) => {
    nativeDialogs.push(raised.message());
    await raised.dismiss();
  });
  const user = await createUser(request);
  const api = await apiSession(request, user);
  await logIn(page, user.email, user.password);
  await expectDashboard(page);

  /** Where the server, not the page, says each card of a column is, in order. */
  async function storedColumn(columnName: string) {
    const board = await api.get<StoredBoard>(`/boards/${new URL(page.url()).pathname.split("/").pop()}`);
    const found = board.columns.find((item) => item.name === columnName)!;
    return { id: found.id, cards: [...found.cards].sort((a, b) => a.order - b.order) };
  }

  // FR-BRD-001, FR-FE-006, OQ-7
  await test.step("K1 create a board with the three default columns", async () => {
    await page.getByRole("button", { name: "New board" }).click();
    await dialog(page).getByLabel("Board name").fill(`[TEST] E2E board ${Date.now()}`);
    await dialog(page).getByRole("button", { name: "Create", exact: true }).click();
    await expect(page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Ideas", "Today's Focus", "Done"]);
  });

  // FR-COL-001, FR-FE-006
  await test.step("K2 create the column Review", async () => {
    await page.getByRole("button", { name: "Add column" }).click();
    await dialog(page).getByLabel("Column name").fill("Review");
    await dialog(page).getByRole("button", { name: "Create column" }).click();
    await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Ideas", "Today's Focus", "Done", "Review"]);
  });

  // FR-CRD-001, FR-FE-006, FR-FE-021
  await test.step("K3 create two cards in Ideas", async () => {
    await addCard(page, "Ideas", "Write spec", "medium");
    await addCard(page, "Ideas", "Fix bug 42", "high");
    await expect(column(page, "Ideas").getByRole("heading", { level: 3 })).toHaveText(["Write spec", "Fix bug 42"]);
    await expect(card(page, "Fix bug 42").getByText("Priority: High")).toBeVisible();
  });

  // FR-FE-008, FR-FE-009, FR-CRD-004, AC-NFR-TD-006.3
  await test.step("K4 drag Write spec to Today's Focus and keep it there after a reload", async () => {
    const moved = await dragCard(page, "Write spec", "Today's Focus");
    await expect(cardTitle(page, "Today's Focus", "Write spec")).toBeVisible();
    await expect(cardTitle(page, "Ideas", "Write spec")).toHaveCount(0);

    const target = await storedColumn("Today's Focus");
    expect(moved.column_id).toBe(target.id);
    expect(target.cards).toEqual([expect.objectContaining({ id: moved.id, order: moved.order })]);
    expect((await storedColumn("Ideas")).cards.map((item) => item.title)).toEqual(["Fix bug 42"]);

    // Before any reload: Back and Forward reuse the browser's cached page, which was
    // rendered before these cards existed.
    await page.getByRole("link", { name: "My tasks", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "My Tasks" })).toBeVisible();
    await page.goBack();
    await expect(cardTitle(page, "Today's Focus", "Write spec")).toBeVisible();
    await expect(cardTitle(page, "Ideas", "Fix bug 42")).toBeVisible();
    await page.goForward();
    await expect(page.getByRole("heading", { level: 1, name: "My Tasks" })).toBeVisible();
    await page.goBack();
    await expect(cardTitle(page, "Today's Focus", "Write spec")).toBeVisible();

    await page.reload();
    await expect(cardTitle(page, "Today's Focus", "Write spec")).toBeVisible();
    await expect(cardTitle(page, "Ideas", "Write spec")).toHaveCount(0);
  });

  // FR-FE-012, FR-CMT-001, FR-CMT-003
  await test.step("K5 add a comment and edit it", async () => {
    await page.getByRole("button", { name: "Open details for Write spec" }).click();
    await dialog(page).getByLabel("Add a comment").fill("Looks good");
    const posted = apiResponse(page, "POST", /\/api\/cards\/[^/]+\/comments$/);
    await dialog(page).getByRole("button", { name: "Post comment" }).click();
    expect((await posted).status()).toBe(201);
    const comments = dialog(page).getByRole("region", { name: "Comments" }).getByRole("listitem");
    await expect(comments).toHaveText([/Looks good/]);
    await dialog(page).getByRole("button", { name: "Edit", exact: true }).click();
    await dialog(page).getByLabel("Edit comment").fill("Looks great");
    // The edit box holds the new text before the save ends, so wait for the response.
    const edited = apiResponse(page, "PATCH", /\/api\/comments\/[^/]+$/);
    await dialog(page).getByRole("button", { name: "Save comment" }).click();
    expect((await edited).status()).toBe(200);
    await expect(dialog(page).getByLabel("Edit comment")).toHaveCount(0);
    await expect(comments).toHaveText([/Looks great/]);

    await page.reload();
    await page.getByRole("button", { name: "Open details for Write spec" }).click();
    await expect(comments).toHaveText([/Looks great/]);
    await dialog(page).getByRole("button", { name: "Close" }).click();
    await expect(dialog(page)).toBeHidden();
  });

  // FR-FE-011, FR-CRD-007
  await test.step("K6 search for bug", async () => {
    const searched = apiResponse(page, "GET", /\/api\/cards$/);
    await page.getByRole("searchbox", { name: "Search cards" }).fill("bug");
    expect((await searched).status()).toBe(200);
    await expect(page.getByRole("heading", { level: 3, name: "Write spec" })).toBeHidden();
    await expect(page.getByRole("heading", { level: 3, name: "Fix bug 42" })).toBeVisible();
    await page.getByRole("searchbox", { name: "Search cards" }).fill("");
    await expect(page.getByRole("heading", { level: 3, name: "Write spec" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: "Fix bug 42" })).toBeVisible();
  });

  // FR-FE-010, AC-FR-CRD-004.7
  await test.step("K7 a fifth card shows the WIP warning without blocking the drop", async () => {
    for (const title of ["Task A", "Task B", "Task C"]) {
      await addCard(page, "Today's Focus", title);
    }
    await expect(column(page, "Today's Focus").getByText("WIP limit exceeded")).toBeHidden();
    await dragCard(page, "Fix bug 42", "Today's Focus");
    await expect(cardTitle(page, "Today's Focus", "Fix bug 42")).toBeVisible();
    await expect(column(page, "Today's Focus").getByText("WIP limit exceeded")).toBeVisible();

    // The order inside the column is stored too, and a reload shows the same order.
    const expected = (await storedColumn("Today's Focus")).cards.map((item) => item.title);
    expect(expected).toHaveLength(5);
    await page.reload();
    await expect(column(page, "Today's Focus").getByRole("heading", { level: 3 })).toHaveText(expected);
    expect(nativeDialogs).toEqual([]);
    await expect(dialog(page)).toHaveCount(0);
  });

  // FR-ANL-001, FR-ANL-003, FR-FE-021
  await test.step("K8 complete a card and see it in analytics", async () => {
    await dragCard(page, "Write spec", "Done");
    await page.reload();
    await expect(cardTitle(page, "Done", "Write spec")).toBeVisible();
    await page.getByRole("button", { name: "Analytics" }).click();
    await expect(page.getByRole("region", { name: "Analytics" }).getByText("Completed this week: 1")).toBeVisible();
  });

  expect(nativeDialogs).toEqual([]);
});
