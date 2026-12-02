import { expect, test } from "@playwright/test";

test.describe("Phase 3 Auth, Gatekeeper, 404, Logo & Responsive Shell", () => {
  test("redirects unauthenticated traffic cleanly and enforces 401/403 API checks", async ({
    page,
    request,
  }) => {
    await page.goto("/dishes");
    await expect(page).toHaveURL(/\/login\?next=%2Fdishes/);

    await page.goto("/reset-password");
    await expect(page).toHaveURL(/\/forgot-password/);

    const meRes = await request.get("/api/v1/me");
    expect(meRes.status()).toBe(401);
    const meJson = (await meRes.json()) as { error: { code: string } };
    expect(meJson.error.code).toBe("UNAUTHENTICATED");

    const csrfRes = await request.patch("/api/v1/me", {
      headers: {
        origin: "https://evil.example",
        "content-type": "application/json",
      },
      data: { displayName: "Blocked" },
    });
    expect(csrfRes.status()).toBe(403);
    const csrfJson = (await csrfRes.json()) as { error: { code: string } };
    expect(csrfJson.error.code).toBe("BAD_ORIGIN");
  });

  test("renders custom logo, accessible leaf contrast, zero Mealwise text, and zero horizontal scroll at 360/768/1280px", async ({
    page,
  }) => {
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });

      for (const route of ["/login", "/signup", "/forgot-password", "/missing-route-404"]) {
        await page.goto(route);

        await expect(page.locator("main")).toHaveCount(1);
        await expect(page.locator("h1")).toHaveCount(1);

        const bodyText = await page.locator("body").innerText();
        expect(bodyText.toLowerCase()).not.toContain("mealwise");

        // Verify custom YouChoose Frying-Pan mark image loaded cleanly
        const logoImg = page.locator('img[src="/brand/youchoose-mark.svg"]').first();
        await expect(logoImg).toBeVisible();
        const loaded = await logoImg.evaluate(
          (el) => el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0,
        );
        expect(loaded).toBe(true);

        // Verify primary Leaf button/link (#58CC02) uses dark forest ink #0F2E00 (rgb(15, 46, 0)), never white
        const primaryColors = await page.evaluate(() => {
          const btn = Array.from(document.querySelectorAll("button, a")).find((el) => {
            const bg = getComputedStyle(el).backgroundColor;
            return bg === "rgb(88, 204, 2)";
          });
          if (!btn) return null;
          return {
            bg: getComputedStyle(btn).backgroundColor,
            color: getComputedStyle(btn).color,
          };
        });
        expect(primaryColors).toEqual({
          bg: "rgb(88, 204, 2)",
          color: "rgb(15, 46, 0)",
        });

        // No horizontal page overflow
        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(hasOverflow).toBe(false);
      }
    }

    // Verify /forgot-password anti-enumeration confirmation message
    await page.goto("/forgot-password");
    await page.getByLabel("Email address").fill("nobody@example.com");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText("If an account exists, we've sent a link.")).toBeVisible();
  });

  test("completes full signup -> / -> /dishes -> sign out -> login -> /settings -> DELETE account + login reject", async ({
    page,
  }) => {
    const uniqueEmail = `e2e-phase3-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
    const password = "KitchenPassword123";

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/signup");
    await page.getByLabel(/Display name/i).fill("Ananya E2E");
    await page.getByLabel(/^Email$/i).fill(uniqueEmail);
    await page.getByLabel(/^Password$/i).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();

    // New user with 0 dishes redirects via / to /dishes
    await expect(page).toHaveURL(/\/dishes/, { timeout: 15_000 });

    // Authenticated visit to /login redirects back away from /login
    await page.goto("/login");
    await expect(page).toHaveURL(/\/dishes/, { timeout: 10_000 });

    // Navigate to Settings and verify stripped S16 fields (no household/dietary/units/notifications)
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    const settingsText = await page.locator("main").innerText();
    expect(settingsText.toLowerCase()).not.toContain("dietary");
    expect(settingsText.toLowerCase()).not.toContain("measurement");
    expect(settingsText.toLowerCase()).not.toContain("household");

    // Update display name
    await page.getByLabel("Display name").fill("Chef Updated");
    await page.getByRole("button", { name: "Save name" }).click();
    await expect(page.getByText("Name saved")).toBeVisible();

    // Check responsive AppShell without horizontal overflow across 1280 / 768 / 360
    // Per DEC-004, Groceries is intentionally omitted from global sidebar/rail/bottom nav.
    await page.setViewportSize({ width: 1280, height: 800 });
    const desktopNav = page.getByRole("navigation", { name: "Main navigation" });
    await expect(desktopNav.getByRole("link", { name: "Dishes" })).toBeVisible();
    await expect(desktopNav.getByRole("link", { name: "Plans" })).toBeVisible();
    await expect(desktopNav.getByRole("link", { name: "Templates" })).toBeVisible();
    await expect(desktopNav.getByRole("link", { name: "Tags" })).toBeVisible();
    await expect(desktopNav.getByRole("link", { name: "Settings" })).toBeVisible();
    await expect(desktopNav.getByRole("link", { name: "Groceries" })).toHaveCount(0);

    for (const width of [1280, 768, 360]) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    // Verify 360 px mobile bottom nav (Dishes · Plans · More, no Groceries) & More sheet
    const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
    await expect(mobileNav.getByRole("link", { name: "Dishes" })).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: "Plans" })).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: "Groceries" })).toHaveCount(0);

    await page.getByRole("button", { name: "More destinations" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("link", { name: /Templates/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Tags/i })).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("link", { name: /Groceries/i })).toHaveCount(0);
    await page.keyboard.press("Escape");

    // Sign out from Settings -> verify /login -> sign back in via /login
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
    await page.getByLabel(/^Email$/i).fill(uniqueEmail);
    await page.getByLabel(/^Password$/i).fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dishes/, { timeout: 15_000 });

    // Delete account cleanly requiring typed DELETE and verify deleted user cannot log back in
    await page.goto("/settings");
    await page.getByRole("button", { name: "Delete account" }).click();
    const deleteConfirmBtn = page.getByRole("button", { name: "Delete my account" });
    await expect(deleteConfirmBtn).toBeDisabled();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await expect(deleteConfirmBtn).toBeEnabled();
    await deleteConfirmBtn.click();

    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
    await page.getByLabel(/^Email$/i).fill(uniqueEmail);
    await page.getByLabel(/^Password$/i).fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByText("Email or password is incorrect.")).toBeVisible({
      timeout: 10_000,
    });
  });
});
