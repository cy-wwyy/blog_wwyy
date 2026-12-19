import { expect, test } from "@playwright/test";

import { login, PASSWORD, USERNAME } from "./helpers";

test.afterEach(async ({ page }) => {
  await page.context().request.post("/api/v1/auth/logout").catch(() => undefined);
});

test("login notifications show in bell, overview and notifications page", async ({
  page,
  context,
}) => {
  await login(page);

  await expect(
    page.getByRole("heading", { name: "最近通知" })
  ).toBeVisible();

  // Clear unread notifications left by earlier test runs.
  const clearResponse = await context.request.post("/api/v1/notifications/read-all");
  expect(clearResponse.ok()).toBe(true);

  // A fresh login creates exactly one new unread login notification.
  const relogin = await context.request.post("/api/v1/auth/login", {
    data: { username: USERNAME, password: PASSWORD, remember: false },
  });
  expect(relogin.ok()).toBe(true);

  await page.reload();

  const bell = page.getByRole("button", { name: /^通知/ });
  await expect(bell).toBeVisible();
  await expect(bell).toHaveAttribute("aria-label", "通知（1 条未读）");

  const recentSection = page.locator("section", {
    has: page.getByRole("heading", { name: "最近通知" }),
  });
  await expect(recentSection.getByText("新登录").first()).toBeVisible();
  await expect(
    recentSection.getByText(/你的账号刚刚在 .+ 登录/).first()
  ).toBeVisible();

  await bell.click();
  const popover = page.locator('[data-slot="popover-content"]');
  await expect(popover).toBeVisible();
  await expect(popover.getByText("1 条未读")).toBeVisible();
  await expect(popover.locator('[data-unread="true"]')).toHaveCount(1);

  // Mark read from the popover.
  await popover.getByRole("button", { name: /标为已读/ }).click();
  await expect(bell).toHaveAttribute("aria-label", "通知");
  await expect(popover.getByText("1 条未读")).toHaveCount(0);

  // Add one more unread notification, then open the full page from the bell.
  const reloginAgain = await context.request.post("/api/v1/auth/login", {
    data: { username: USERNAME, password: PASSWORD, remember: false },
  });
  expect(reloginAgain.ok()).toBe(true);
  await page.reload();

  await expect(bell).toHaveAttribute("aria-label", "通知（1 条未读）");
  await bell.click();
  await page
    .locator('[data-slot="popover-content"]')
    .getByRole("button", { name: "查看全部通知" })
    .click();

  await expect(page).toHaveURL(/\/admin\/notifications$/);
  await expect(
    page.getByRole("heading", { name: "通知", level: 1 })
  ).toBeVisible();

  const listCard = page.locator("section.admin-glass-card", {
    has: page.getByRole("button", { name: "全部", exact: true }),
  });

  // Unread filter shows only the single unread notification.
  await listCard.getByRole("button", { name: /^未读/ }).click();
  await expect(listCard.locator('[data-unread="true"]')).toHaveCount(1);
  await expect(listCard.locator('[data-unread="false"]')).toHaveCount(0);

  await listCard.getByRole("button", { name: /^将.*标为已读$/ }).click();
  await expect(page.getByText("没有未读通知")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "全部标为已读" })
  ).toBeDisabled();

  // Back to all notifications: mark one read? All are read now; delete one.
  await listCard.getByRole("button", { name: "全部", exact: true }).click();
  const countLabel = listCard.getByText(/共 \d+ 条/);
  await expect(countLabel).toBeVisible();
  const totalBefore = Number((await countLabel.textContent())?.match(/\d+/)?.[0]);
  expect(totalBefore).toBeGreaterThan(0);

  await listCard.getByRole("button", { name: /^删除/ }).first().click();
  await expect(countLabel).toHaveText(`共 ${totalBefore - 1} 条`);
});
