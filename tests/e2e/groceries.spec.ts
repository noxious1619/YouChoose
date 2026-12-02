import { expect, test } from "@playwright/test";
import { SYSTEM_TAG_IDS } from "@/lib/constants";

test.describe("Phase 7 Gross Grocery Aggregator & Checklists E2E", () => {
  test("handles empty states, unit-separated totals, People scaling + persistence, check-offs + Got it, Copy list, /groceries redirect across 360/768/1280px", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await context.newPage();

    const email = `e2e-phase7-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
    const password = "KitchenPassword123";

    await page.goto("/signup");
    await page.getByLabel(/^Email$/i).fill(email);
    await page.getByLabel(/^Password$/i).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/dishes/, { timeout: 15_000 });

    // 0. Global nav does not show Groceries (DEC-004: accessed via plan Schedule | Groceries tabs)
    await expect(
      page
        .getByRole("navigation", { name: "Main navigation" })
        .getByRole("link", { name: "Groceries" }),
    ).toHaveCount(0);

    // 1. Direct /groceries bookmark with 0 plans & 0 dishes -> redirects to /plans (S8 "Add a few dishes first")
    await page.goto("/groceries");
    await expect(page).toHaveURL(/\/plans$/);
    await expect(page.getByRole("heading", { name: "Add a few dishes first" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Add dish" })).toBeVisible();

    // Seed dishes with pinch, duplicate unit variant (g + pcs), and distinct ingredient
    await page.evaluate(
      async ({ heavyTag, lightTag }) => {
        const postDish = (
          name: string,
          tagIds: string[],
          ingredients: Array<{ name: string; quantity: number | null; unit: string }>,
        ) =>
          fetch("/api/v1/dishes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name,
              instructions: null,
              youtubeUrl: null,
              tagIds,
              ingredients,
            }),
          });

        await Promise.all([
          postDish(
            "Paneer Curry",
            [heavyTag],
            [
              { name: "Tomato", quantity: 150, unit: "g" },
              { name: "Salt", quantity: null, unit: "pinch" },
            ],
          ),
          postDish(
            "Breakfast Oats",
            [lightTag],
            [
              { name: "Oats", quantity: 80, unit: "g" },
              { name: "tomato", quantity: 2, unit: "pcs" },
              { name: "salt", quantity: null, unit: "pinch" },
            ],
          ),
        ]);
      },
      { heavyTag: SYSTEM_TAG_IDS.HEAVY_MEAL, lightTag: SYSTEM_TAG_IDS.LIGHT_MEAL },
    );

    // 2. Direct /groceries bookmark with >= 1 dish and 0 plans -> redirects to /plans (S8 "Plan your first week")
    await page.goto("/groceries");
    await expect(page).toHaveURL(/\/plans$/);
    await expect(page.getByRole("heading", { name: "Plan your first week" })).toBeVisible();
    await expect(page.getByRole("button", { name: "New plan" })).toBeVisible();
    await expect(page.getByText(/Mealwise/i)).toHaveCount(0);

    // 3. Create a Day plan (default People = 1) using a template matching our two dishes
    await page.evaluate(
      async ({ heavyTag, lightTag }) => {
        const tmplRes = await fetch("/api/v1/templates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Two Meal Grocery Template",
            tagIds: [heavyTag, lightTag],
          }),
        });
        const tmplPayload = (await tmplRes.json()) as { data: { id: string } };

        await fetch("/api/v1/plans/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            timeframe: "day",
            startDate: "2026-12-03",
            templateId: tmplPayload.data.id,
            peopleCount: 1,
            name: "Grocery E2E Plan",
          }),
        });
      },
      { heavyTag: SYSTEM_TAG_IDS.HEAVY_MEAL, lightTag: SYSTEM_TAG_IDS.LIGHT_MEAL },
    );

    // 4a. Access S11 Groceries from Plans -> open plan -> Schedule | Groceries tab (primary path per DEC-004)
    await page.goto("/plans");
    await page.getByRole("link", { name: /Grocery E2E Plan/i }).click();
    await expect(page).toHaveURL(/\/plans\/[0-9a-f-]+$/);
    await page.getByRole("tab", { name: "Groceries" }).click();
    await expect(page).toHaveURL(/\/plans\/[0-9a-f-]+\/groceries$/);

    // 4b. Direct /groceries bookmark also redirects cleanly to latest plan's Groceries tab
    await page.goto("/groceries");
    await expect(page).toHaveURL(/\/plans\/[0-9a-f-]+\/groceries$/);
    await expect(page.getByRole("heading", { name: "Grocery E2E Plan" })).toBeVisible();
    await expect(page.getByText("4 items for 1 person")).toBeVisible();
    await expect(
      page.getByText("Totals only. YouChoose doesn't track what you already have."),
    ).toBeVisible();

    // Check Pinch row renders as "Salt (pinch)" and separate unit rows stay unmerged
    await expect(page.getByText("Salt (pinch)")).toBeVisible();
    await expect(page.getByText("80 g")).toBeVisible();
    await expect(page.getByText("150 g")).toBeVisible();
    await expect(page.getByText("2 pcs")).toBeVisible();
    await expect(page.getByRole("button", { name: "Uncheck all" })).toHaveCount(0);

    // 5. Instant People scaling: 1 -> 2 -> 3 -> 4+ -> stepper 5 -> persists after reload
    const peopleGroup = page.getByRole("radiogroup", { name: "People count" });
    await peopleGroup.getByRole("radio", { name: "2" }).click();
    await expect(page.getByText("4 items for 2 people")).toBeVisible();
    await expect(page.getByText("160 g")).toBeVisible();
    await expect(page.getByText("300 g")).toBeVisible();
    await expect(page.getByText("4 pcs")).toBeVisible();

    await peopleGroup.getByRole("radio", { name: "3" }).click();
    await expect(page.getByText("240 g")).toBeVisible();

    await peopleGroup.getByRole("radio", { name: "4+" }).click();
    await expect(page.getByText("320 g")).toBeVisible();

    const patchPeoplePromise = page.waitForResponse(async (res) => {
      if (!res.url().includes("/api/v1/plans/") || res.request().method() !== "PATCH") {
        return false;
      }
      const payload = (await res.json()) as { data?: { peopleCount?: number } };
      return payload.data?.peopleCount === 5;
    });
    await page.getByRole("button", { name: "More people" }).click();
    await expect(page.getByText("4 items for 5 people")).toBeVisible();
    await expect(page.getByText("400 g")).toBeVisible();
    await expect(page.getByText("750 g")).toBeVisible();
    await expect(page.getByText("10 pcs")).toBeVisible();
    await expect(page.getByText("Salt (pinch)")).toBeVisible();
    await patchPeoplePromise;

    await page.reload();
    await expect(page.getByText("4 items for 5 people")).toBeVisible();
    await expect(page.getByText("750 g")).toBeVisible();

    // 6. Check off items -> move into expanded "Got it (2)", wait for debounced PUT, persist after reload
    const syncCheckedPromise = page.waitForResponse(async (res) => {
      if (!res.url().endsWith("/grocery/checked") || res.request().method() !== "PUT") {
        return false;
      }
      const payload = (await res.json()) as { data?: { keys?: string[] } };
      return payload.data?.keys?.length === 2;
    });
    await page.getByRole("checkbox", { name: /Oats/i }).click();
    await page.getByRole("checkbox", { name: /Salt \(pinch\)/i }).click();

    await expect(page.getByRole("heading", { name: "Got it (2)" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Uncheck all" })).toBeVisible();
    await syncCheckedPromise;

    await page.reload();
    await expect(page.getByRole("heading", { name: "Got it (2)" })).toBeVisible();

    // 7. Copy list copies only unchecked items -> verify clipboard contents
    await page.getByRole("button", { name: "Copy list" }).click();
    await expect(page.getByText("List copied")).toBeVisible();
    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toContain("Grocery E2E Plan — groceries for 5 people");
    expect(clipboardText).toContain("Tomato — 750 g");
    expect(clipboardText).toContain("Tomato — 10 pcs");
    expect(clipboardText).not.toContain("Oats");
    expect(clipboardText).not.toContain("Salt");

    // Check remaining items -> all checked -> Copy list toasts "Everything is checked off"
    const syncAllCheckedPromise = page.waitForResponse(async (res) => {
      if (!res.url().endsWith("/grocery/checked") || res.request().method() !== "PUT") {
        return false;
      }
      const payload = (await res.json()) as { data?: { keys?: string[] } };
      return payload.data?.keys?.length === 4;
    });
    await page.getByRole("checkbox", { name: /10 pcs/i }).click();
    await page.getByRole("checkbox", { name: /750 g/i }).click();
    await expect(page.getByRole("heading", { name: "Got it (4)" })).toBeVisible();
    await expect(page.getByText("Everything is checked off.")).toBeVisible();
    await syncAllCheckedPromise;

    await page.getByRole("button", { name: "Copy list" }).click();
    await expect(page.getByText("Everything is checked off", { exact: true })).toBeVisible();

    // Uncheck all clears Got it section
    const uncheckSyncPromise = page.waitForResponse(async (res) => {
      if (!res.url().endsWith("/grocery/checked") || res.request().method() !== "PUT") {
        return false;
      }
      const payload = (await res.json()) as { data?: { keys?: string[] } };
      return payload.data?.keys?.length === 0;
    });
    await page.getByRole("button", { name: "Uncheck all" }).click();
    await expect(page.getByRole("heading", { name: /Got it/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Uncheck all" })).toHaveCount(0);
    await uncheckSyncPromise;

    // 8. Responsive check at 360 / 768 / 1280px (no horizontal overflow)
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    // 9. Account cleanup
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/settings");
    await page.getByRole("button", { name: "Delete account" }).click();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await page.getByRole("button", { name: "Delete my account" }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });

    await context.close();
  });
});
