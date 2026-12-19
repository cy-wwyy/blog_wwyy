import { expect, type Page } from "@playwright/test";

export const USERNAME = process.env.E2E_USERNAME ?? "arya";
export const PASSWORD = process.env.E2E_PASSWORD ?? "123456";

export async function login(
  page: Page,
  options: { remember?: boolean } = {}
) {
  await page.goto("/login");
  await page.locator("#username").fill(USERNAME);
  await page.locator("#password").fill(PASSWORD);
  if (options.remember) {
    await page.getByText("30 天内免登录").click();
    await expect(page.locator("#remember")).toBeChecked();
  }
  await Promise.all([
    page.waitForURL((url) => url.pathname === "/admin"),
    page.locator('button[type="submit"]').click(),
  ]);
}
