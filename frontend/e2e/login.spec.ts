import { expect, test, type Page } from "@playwright/test";

const USERNAME = process.env.E2E_USERNAME ?? "arya";
const PASSWORD = process.env.E2E_PASSWORD ?? "123456";

const CHARACTERS = ["purple", "black", "orange", "yellow"] as const;

function character(page: Page, name: (typeof CHARACTERS)[number]) {
  return page.locator(`[data-character="${name}"]`);
}

function styleOf(page: Page, name: (typeof CHARACTERS)[number], prop: "transform" | "height") {
  return character(page, name).evaluate(
    (element, property) => (element as HTMLElement).style[property],
    prop
  );
}

test("renders login form and four characters", async ({ page }) => {
  await page.goto("/login");

  await expect(page).toHaveTitle("登录 · blog_wwyy");
  await expect(page.getByRole("heading", { name: "欢迎回来！" })).toBeVisible();
  await expect(page.getByText("请输入您的登录信息")).toBeVisible();
  await expect(page.getByLabel("用户名", { exact: true })).toBeVisible();
  await expect(page.getByLabel("密码", { exact: true })).toBeVisible();
  await expect(page.getByText("30 天内免登录")).toBeVisible();
  await expect(page.locator('button[type="submit"]')).toBeVisible();

  for (const name of CHARACTERS) {
    await expect(character(page, name)).toBeVisible();
  }
});

test("validates minimum lengths before submitting", async ({ page }) => {
  await page.goto("/login");
  await page.locator('button[type="submit"]').click();

  await expect(page.getByText("用户名至少 4 个字符")).toBeVisible();
  await expect(page.getByText("密码至少 4 个字符")).toBeVisible();
});

test("characters follow the mouse and react to password visibility", async ({
  page,
}) => {
  await page.goto("/login");

  await page.mouse.move(100, 100);
  await page.waitForTimeout(150);
  const first = await styleOf(page, "purple", "transform");
  await page.mouse.move(900, 700);
  await page.waitForTimeout(150);
  const second = await styleOf(page, "purple", "transform");
  expect(second).not.toBe(first);

  await page.locator("#password").fill("secret12");
  await expect
    .poll(() => styleOf(page, "purple", "height"))
    .toBe("440px");
  await expect
    .poll(() => styleOf(page, "purple", "transform"))
    .toContain("translateX(40px)");

  await page.getByRole("button", { name: "显示密码" }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await expect(page.getByRole("button", { name: "隐藏密码" })).toBeVisible();
  await expect
    .poll(() => styleOf(page, "purple", "transform"))
    .toBe("skewX(0deg)");
});

test("shows login failure below inputs and above submit button", async ({
  page,
}) => {
  await page.goto("/login");
  await page.locator("#username").fill(USERNAME);
  await page.locator("#password").fill("wrongpass123");
  await page.locator('button[type="submit"]').click();

  const alert = page.locator('[data-slot="alert"]');
  await expect(alert).toBeVisible();
  await expect(alert).toContainText("登录失败");
  await expect(alert).toContainText("用户名或密码错误。");

  const layout = await page.evaluate(() => {
    const alertBox = document.querySelector('[data-slot="alert"]')!.getBoundingClientRect();
    const passwordBox = document.querySelector("#password")!.getBoundingClientRect();
    const buttonBox = document.querySelector('button[type="submit"]')!.getBoundingClientRect();
    return {
      alertTop: alertBox.top,
      alertBottom: alertBox.bottom,
      passwordBottom: passwordBox.bottom,
      buttonTop: buttonBox.top,
    };
  });
  expect(layout.alertTop).toBeGreaterThan(layout.passwordBottom);
  expect(layout.alertBottom).toBeLessThan(layout.buttonTop);
});

test("remember-me login sets a 30-day cookie", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#username").fill(USERNAME);
  await page.locator("#password").fill(PASSWORD);
  await page.getByText("30 天内免登录").click();
  await expect(page.locator("#remember")).toBeChecked();

  await Promise.all([
    page.waitForURL((url) => url.pathname === "/admin"),
    page.locator('button[type="submit"]').click(),
  ]);

  const cookies = await page.context().cookies();
  const session = cookies.find((cookie) => cookie.name === "blog_session");
  expect(session).toBeDefined();
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe("Lax");
  const days = ((session?.expires ?? 0) - Date.now() / 1000) / 86400;
  expect(days).toBeGreaterThan(29);
  expect(days).toBeLessThanOrEqual(30);

  await page.evaluate(async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
  });
});

test("mobile layout hides illustration and does not overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");

  await expect(character(page, "purple")).toBeHidden();
  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(overflows).toBe(false);
});
