import { expect, test } from "@playwright/test";
import { SYSTEM_TAG_IDS } from "@/lib/constants";

test.describe("Phase 6 Meal Plans & Schedule Editing E2E", () => {
  test("creates Week & Month plans, inspects pool warnings, edits slots with View/Edit toggle, exports .txt, and cleans up across 360/768/1280px", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const email = `e2e-phase6-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
    const password = "KitchenPassword123";

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/signup");
    await page.getByLabel(/^Email$/i).fill(email);
    await page.getByLabel(/^Password$/i).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/dishes/, { timeout: 15_000 });

    // 1. S8 0-dishes empty state -> "Add a few dishes first"
    await page.goto("/plans");
    await expect(page.getByRole("heading", { name: "Add a few dishes first" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Add dish" })).toBeVisible();

    // Seed 3 dishes cleanly via authenticated session endpoints
    // 1 Light Meal (single-dish warning), 2 Heavy Meal (swap/reroll variety), 0 Light Snack (empty pool warning)
    await page.evaluate(
      async ({ lightTag, heavyTag }) => {
        const postDish = (name: string, tagIds: string[]) =>
          fetch("/api/v1/dishes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name,
              instructions: null,
              youtubeUrl: null,
              tagIds,
              ingredients: [{ name: "Salt", quantity: null, unit: "pinch" }],
            }),
          });
        await Promise.all([
          postDish("Veg Poha", [lightTag]),
          postDish("Rajma Chawal", [heavyTag]),
          postDish("Palak Paneer", [heavyTag]),
        ]);
      },
      { lightTag: SYSTEM_TAG_IDS.LIGHT_MEAL, heavyTag: SYSTEM_TAG_IDS.HEAVY_MEAL },
    );

    // 2. S8 >= 1 dish empty state -> "Plan your first week"
    await page.reload();
    await expect(page.getByRole("heading", { name: "Plan your first week" })).toBeVisible();
    await page.getByRole("button", { name: "New plan" }).click();
    await expect(page).toHaveURL(/\/plans\/new$/);

    // 3. S9 New Plan -> verify defaults & live pool preview warnings
    await expect(page.getByLabel("Start date")).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
    await expect(
      page.getByText("Only one dish has the tag Light Meal, so it repeats."),
    ).toBeVisible();
    await expect(
      page.getByText("No dishes with this tag. These meals will stay empty."),
    ).toBeVisible();

    await page.getByLabel(/Plan name/i).fill("Week Test Plan");
    await page.getByRole("button", { name: "Generate plan" }).click();
    await expect(page).toHaveURL(/\/plans\/[0-9a-f-]+$/, { timeout: 15_000 });

    // 4. S10 Schedule View Mode (DEC-002): calm reading view, warnings visible, Groceries placeholder works
    await expect(page.getByRole("heading", { name: "Week Test Plan" })).toBeVisible();
    await expect(page.getByText(/7 meals are empty\./i)).toBeVisible();
    await expect(
      page.getByText("Only one dish has the tag Light Meal, so it repeats."),
    ).toBeVisible();
    // + Add meal must be hidden in View mode
    await expect(page.getByRole("button", { name: "Add meal" })).toHaveCount(0);

    // Check Groceries tab round-trip (S10 <-> S11)
    await page.getByRole("tab", { name: "Groceries" }).click();
    await expect(page).toHaveURL(/\/plans\/[0-9a-f-]+\/groceries$/);
    await expect(page.getByRole("heading", { name: "To buy" })).toBeVisible();
    await page.getByRole("tab", { name: "Schedule" }).click();
    await expect(page).toHaveURL(/\/plans\/[0-9a-f-]+$/);

    // 5. Switch to Edit Mode -> Swap empty Light Snack slot ("Show all dishes" auto-enabled!)
    await page.getByRole("button", { name: "Edit plan" }).click();
    await expect(page.getByRole("button", { name: "Add meal" }).first()).toBeVisible();

    await page.getByRole("button", { name: "Empty — choose a dish" }).first().click();
    await expect(page.getByRole("heading", { name: "Pick a dish" })).toBeVisible();
    await expect(page.getByRole("switch")).toBeChecked();
    await page.getByRole("button", { name: /Rajma Chawal/i }).click();
    // Empty meals drop from 7 -> 6
    await expect(page.getByText(/6 meals are empty\./i)).toBeVisible();

    // Test Reroll & Add meal & Remove meal on Day 1
    await page.getByRole("button", { name: "Meal options for Heavy Meal" }).first().click();
    await page.getByRole("menuitem", { name: "Reroll" }).click();

    await page.getByRole("button", { name: "Add meal" }).first().click();
    await expect(page.getByRole("heading", { name: "Add meal" })).toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Light Meal/i })
      .click();
    await expect(page.getByText("Meal added")).toBeVisible();

    await page.getByRole("button", { name: "Meal options for Light Meal" }).nth(1).click();
    await page.getByRole("menuitem", { name: "Remove meal" }).click();
    await expect(page.getByText("Meal removed")).toBeVisible();

    // Exit Edit Mode cleanly ("Done")
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByRole("button", { name: "Add meal" })).toHaveCount(0);

    // 6. Header menu -> Esc focus return, Reshuffle, Rename, Download .txt (DEC-001)
    const planOptionsBtn = page.getByRole("button", { name: "Plan options" });
    await planOptionsBtn.click();
    await page.getByRole("menuitem", { name: "Reshuffle dishes…" }).click();
    await expect(page.getByRole("heading", { name: "Reshuffle dishes" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(planOptionsBtn).toBeFocused();

    await planOptionsBtn.click();
    await page.getByRole("menuitem", { name: "Reshuffle dishes…" }).click();
    await page.getByRole("radio", { name: /Replace all dishes/i }).click();
    await page.getByRole("button", { name: "Reshuffle", exact: true }).click();
    await expect(page.getByText("Dishes reshuffled")).toBeVisible();

    await planOptionsBtn.click();
    await page.getByRole("menuitem", { name: "Rename" }).click();
    await page.getByRole("dialog").getByLabel("Plan name").fill("Renamed Week Plan");
    await page.getByRole("dialog").getByRole("button", { name: "Save name" }).click();
    await expect(page.getByRole("heading", { name: "Renamed Week Plan" })).toBeVisible();

    await planOptionsBtn.click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: /Download plan/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("renamed-week-plan.txt");

    // 7. Create a Month plan -> verify "Days 1–7" & "Days 29–30" on desktop and DateStrip at 360/768/1280px
    await page.goto("/plans/new");
    await page.getByRole("radio", { name: "Month" }).click();
    await page.getByLabel(/Plan name/i).fill("December Month Plan");
    await page.getByRole("button", { name: "Generate plan" }).click();
    await expect(page).toHaveURL(/\/plans\/[0-9a-f-]+$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Days 1–7" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Days 29–30" })).toBeVisible();

    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      if (width < 1024) {
        await expect(page.getByRole("tablist", { name: "Plan days" })).toBeVisible();
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    // Check /plans list layout across 360/768/1280px too
    await page.goto("/plans");
    await expect(page.getByText("Renamed Week Plan")).toBeVisible();
    await expect(page.getByText("December Month Plan")).toBeVisible();
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    // Delete both plans cleanly + delete user via Settings
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/settings");
    await page.getByRole("button", { name: "Delete account" }).click();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await page.getByRole("button", { name: "Delete my account" }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
  });
});
