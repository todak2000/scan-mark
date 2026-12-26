import { test, expect } from "@playwright/test";

/**
 * Phase 9.3: Cross-browser login flow.
 * Runs on every configured browser (Chrome, Firefox, Safari, Edge, mobile).
 */
test.describe("Login page", () => {
  test("renders the sign-in form with email and password fields", async ({ page }) => {
    await page.goto("/login");

    await expect(page.getByRole("heading", { name: /scanmark/i })).toBeVisible();
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
  });

  test("shows validation when submitting empty form", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /sign in/i }).click();

    // HTML5 required validation prevents submission; email field should report validity
    const emailValid = await page.locator("#email").evaluate(
      (el: HTMLInputElement) => el.validity.valid,
    );
    expect(emailValid).toBe(false);
  });

  test("accepts keyboard input in both fields", async ({ page }) => {
    await page.goto("/login");

    await page.locator("#email").fill("admin@scanmark.test");
    await page.locator("#password").fill("Secret123!");

    await expect(page.locator("#email")).toHaveValue("admin@scanmark.test");
    await expect(page.locator("#password")).toHaveValue("Secret123!");
  });

  test("forgot password link is visible", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText(/forgot password/i)).toBeVisible();
  });
});
