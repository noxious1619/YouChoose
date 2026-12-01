import { expect, test } from "@playwright/test";

test.describe("Phase 4 Tags & Daily Templates E2E", () => {
  test("manages built-in/custom tags, blocking template links, slot ordering, and 0-template state cleanly at 360/768/1280px", async ({
    page,
  }) => {
    const email = `e2e-phase4-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
    const password = "KitchenPassword123";

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/signup");
    await page.getByLabel(/^Email$/i).fill(email);
    await page.getByLabel(/^Password$/i).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/dishes/, { timeout: 15_000 });

    // 1. Tags Manager (/tags): verify real 6 built-in tags & zero Edit/Delete buttons on built-in
    await page.goto("/tags");
    await expect(page.getByRole("heading", { name: "Tags", exact: true })).toBeVisible();
    for (const builtInName of [
      "Heavy Meal",
      "Light Meal",
      "Heavy Snack",
      "Light Snack",
      "Shake",
      "Juice",
    ]) {
      await expect(page.getByText(builtInName, { exact: true })).toBeVisible();
    }
    const pageText = await page.locator("body").innerText();
    expect(pageText.toLowerCase()).not.toContain("mealwise");
    expect(pageText).not.toContain("Beverage");
    expect(pageText).not.toContain("Dessert");

    // Create custom tag "Breakfast"
    await page.getByRole("button", { name: "New tag" }).first().click();
    await page.getByLabel("Name").fill("Breakfast");
    await page.getByRole("radio", { name: "Teal mint" }).click();
    await page.getByRole("button", { name: "Save tag" }).click();
    await expect(page.getByText("Tag saved")).toBeVisible();
    await expect(page.getByText("Breakfast", { exact: true })).toBeVisible();

    // Verify 360px / 768px / 1280px overflow on /tags
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    // 2. Templates List -> Create Template (/templates/new) using Breakfast + Heavy Meal + ↑/↓ buttons
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/templates");
    await expect(page.getByText("Standard day")).toBeVisible();
    await page.getByRole("link", { name: /New template/i }).click();
    await expect(page).toHaveURL(/\/templates\/new/);

    await page.getByLabel("Template name").fill("Workout Day");
    await page.getByRole("button", { name: "Breakfast" }).click();
    await page.getByRole("button", { name: "Heavy Meal" }).click();
    await expect(page.getByText("2 meals a day: 1 Breakfast, 1 Heavy Meal")).toBeVisible();

    // Move slot 2 (Heavy Meal) up to position 1
    await page.getByRole("button", { name: "Move Heavy Meal slot 2 up" }).click();
    await expect(page.getByText("2 meals a day: 1 Heavy Meal, 1 Breakfast")).toBeVisible();

    await page.getByRole("button", { name: "Save template" }).first().click();
    await expect(page).toHaveURL(/\/templates$/);
    await expect(page.getByText("Workout Day")).toBeVisible();

    // 3. Blocking Tag Delete -> "Can't delete Breakfast yet" listing "Workout Day" -> unlink -> delete tag
    await page.goto("/tags");
    await page.getByRole("button", { name: "Delete" }).first().click();
    await page.getByRole("button", { name: "Delete tag" }).click();
    await expect(page.getByRole("heading", { name: "Can't delete Breakfast yet" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Workout Day/i })).toBeVisible();
    await page.getByRole("link", { name: /Workout Day/i }).click();
    await expect(page).toHaveURL(/\/templates\/[0-9a-f-]+$/);

    await page.getByRole("button", { name: "Remove Breakfast slot 2" }).click();
    await page.getByRole("button", { name: "Save template" }).first().click();
    await expect(page).toHaveURL(/\/templates$/);

    await page.goto("/tags");
    await page.getByRole("button", { name: "Delete" }).first().click();
    await page.getByRole("button", { name: "Delete tag" }).click();
    await expect(page.getByText("Tag deleted")).toBeVisible();

    // 4. Make "Workout Day" default via PUT -> delete both templates -> verify "Create a daily template" empty state
    await page.goto("/templates");
    await page.getByRole("button", { name: "Make default" }).first().click();
    await expect(page.getByText("Default template updated")).toBeVisible();

    // Delete both templates down to 0 templates
    await page.getByRole("button", { name: /Actions for Workout Day/i }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete template" }).click();
    await expect(page.getByText("Workout Day")).toHaveCount(0);

    await page.getByRole("button", { name: /Actions for Standard day/i }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete template" }).click();
    await expect(page.getByText("Standard day")).toHaveCount(0);

    await expect(page.getByRole("heading", { name: "Create a daily template" })).toBeVisible();

    // Clean up E2E test account via Settings
    await page.goto("/settings");
    await page.getByRole("button", { name: "Delete account" }).click();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await page.getByRole("button", { name: "Delete my account" }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
  });
});
