import { expect, test } from "@playwright/test";

import { login, USERNAME } from "./helpers";

test.afterEach(async ({ page }) => {
  await page.context().request.post("/api/v1/auth/logout").catch(() => undefined);
});

test("unauthenticated admin redirects to login", async ({ page }) => {
  await page.goto("/admin");

  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "欢迎回来！" })
  ).toBeVisible();
});

test("login opens admin shell and navigates sections", async ({ page }) => {
  await login(page);

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "概览", level: 1 })).toBeVisible();
  await expect(page.getByText("今天写点什么？")).toBeVisible();
  await expect(page.getByRole("link", { name: "blog_wwyy" })).toBeVisible();

  for (const label of [
    "概览",
    "文章",
    "媒体",
    "站点设置",
    "外观主题",
    "个人资料",
  ]) {
    await expect(
      page.getByRole("link", { name: label, exact: true }).first()
    ).toBeVisible();
  }

  await page.getByRole("link", { name: "文章", exact: true }).first().click();
  await expect(page).toHaveURL(/\/admin\/posts$/);
  await expect(page.getByRole("heading", { name: "文章", level: 1 })).toBeVisible();
  await expect(page.getByText("新建文章").first()).toBeVisible();

  // 分类与标签作为文章的子页面从顶栏进入，面包屑可返回文章列表。
  await page.getByRole("button", { name: "分类", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/categories$/);
  await expect(
    page.getByRole("heading", { name: "分类", level: 1 })
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "breadcrumb" })
    .getByRole("link", { name: "文章", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/posts$/);
});

test("user menu logs out and clears the session cookie", async ({ page }) => {
  await login(page);

  await page.getByRole("button", { name: "账号菜单" }).click();
  await expect(page.getByText(`@${USERNAME}`)).toBeVisible();
  await page.getByRole("menuitem", { name: "退出登录" }).click();

  await expect(page).toHaveURL(/\/login$/);
  const cookies = await page.context().cookies();
  expect(cookies.find((cookie) => cookie.name === "blog_session")).toBeUndefined();
});

test("mobile admin layout opens the sidebar sheet without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);

  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(overflows).toBe(false);

  await page.getByRole("button", { name: "切换侧边栏" }).click();
  await expect(
    page.getByRole("link", { name: "文章", exact: true }).first()
  ).toBeVisible();
});
