import { expect, test } from "@playwright/test";
import { apiResponse, apiSession, createUser, expectDashboard, logIn } from "./support";

/**
 * The bell and its unread count, with two accounts. The other account acts through the API,
 * so every number the browser shows comes from the server. The second notification arrives
 * through the 30-second poll, without a reload.
 */
test("the bell shows the server's unread count", async ({ page, request }) => {
  test.setTimeout(90_000);
  const owner = await createUser(request, "E2E Owner (synthetic)");
  const member = await createUser(request, "E2E Member (synthetic)");
  const ownerApi = await apiSession(request, owner);

  const board = await ownerApi.post<{ id: string }>("/boards", { name: `[TEST] E2E bell ${Date.now()}` });
  const detail = await ownerApi.get<{ columns: { id: string }[] }>(`/boards/${board.id}`);
  const card = await ownerApi.post<{ id: string }>(`/columns/${detail.columns[0].id}/cards`, {
    title: "Review the draft",
    assignee_email: member.email,
  });

  await logIn(page, member.email, member.password);
  await expectDashboard(page);
  const bell = (count: number) => page.getByRole("button", { name: `Notifications, ${count} unread`, exact: true });
  const list = page.getByRole("region", { name: "Notification list" });

  await test.step("an assignment counts as 1", async () => {
    await expect(bell(1)).toHaveText("1");
  });

  await test.step("a new comment raises the count to 2 at the next poll", async () => {
    await ownerApi.post(`/cards/${card.id}/comments`, { content: "Please look at this" });
    await expect(bell(2)).toHaveText("2", { timeout: 45_000 });
  });

  await test.step("reading one notification lowers the stored count to 1", async () => {
    await bell(2).click();
    await expect(list.getByRole("button")).toHaveCount(2);
    const read = apiResponse(page, "PATCH", /\/api\/notifications\/[^/]+\/read$/);
    await list.getByRole("button").first().click();
    expect((await read).status()).toBe(200);
    await expect(page).toHaveURL((url) => url.pathname === `/boards/${board.id}`);
    await expect(bell(1)).toBeVisible();
    await page.reload();
    await expect(bell(1)).toHaveText("1");
    expect((await ownerApi.get<{ unread_count: number }>("/notifications")).unread_count).toBe(0);
  });
});
