import { test, expect } from "@playwright/test";

/**
 * Phase 9.3: Offline indicator behavior across browsers.
 * Simulates network toggle and verifies the banner appears.
 */
test.describe("Offline indicator", () => {
  test("shows offline banner when network is disconnected", async ({ page, context }) => {
    await page.goto("/login");

    // Simulate going offline
    await context.setOffline(true);

    // The OfflineIndicator listens to window 'offline' event
    const banner = page.getByRole("alert");
    await expect(banner).toBeVisible({ timeout: 5000 });
    await expect(banner).toContainText(/you are offline/i);
  });

  test("shows reconnected banner when network is restored", async ({ page, context }) => {
    await page.goto("/login");

    // Go offline then back online
    await context.setOffline(true);
    await page.getByRole("alert").waitFor({ state: "visible", timeout: 5000 });

    await context.setOffline(false);

    const banner = page.getByRole("alert");
    await expect(banner).toContainText(/back online/i);
  });
});
