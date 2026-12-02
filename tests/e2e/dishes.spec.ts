import { expect, test } from "@playwright/test";

test.describe("Phase 5 Dishes Dictionary, Search & Photo Uploads E2E", () => {
  test("creates dish with photo, pinch unit, inline tag & YouTube; searches offline; scales servings; edits & deletes across 360/768/1280px", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const email = `e2e-phase5-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
    const password = "KitchenPassword123";

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/signup");
    await page.getByLabel(/^Email$/i).fill(email);
    await page.getByLabel(/^Password$/i).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/dishes/, { timeout: 15_000 });

    // 1. S5 Empty state & responsive layout check
    await expect(page.getByRole("heading", { name: "Add your first dish" })).toBeVisible();
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    // 2. Test dirty discard modal on /dishes/new
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("button", { name: "Add dish" }).click();
    await expect(page).toHaveURL(/\/dishes\/new$/);

    await expect(
      page.getByText("Add a tag so this dish can be picked for meal plans."),
    ).toBeVisible();

    await page.getByLabel(/Dish name/i).fill("Temporary Dish");
    await page.getByRole("button", { name: "Cancel" }).first().click();
    await expect(page.getByRole("heading", { name: "Discard changes?" })).toBeVisible();
    await page.getByRole("button", { name: "Discard changes" }).click();
    await expect(page).toHaveURL(/\/dishes$/);

    // 3. Create Palak Paneer cleanly with photo, inline + New tag, Enter row append, pinch, duplicate warning & YouTube
    await page.getByRole("button", { name: "Add dish" }).click();
    await expect(page).toHaveURL(/\/dishes\/new$/);

    // Inline + New tag auto-selects on creation
    await page.getByRole("button", { name: "New tag" }).click();
    await page.getByRole("dialog").getByLabel("Name", { exact: true }).fill("High Protein");
    await page.getByRole("dialog").getByRole("button", { name: "Save tag" }).click();
    await expect(page.getByText("Tag saved")).toBeVisible();
    await expect(page.getByRole("button", { name: "High Protein" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Also select Heavy Meal
    await page.getByRole("button", { name: "Heavy Meal", exact: true }).click();
    await expect(
      page.getByText("Add a tag so this dish can be picked for meal plans."),
    ).toHaveCount(0);

    // Reject > 15 MB photo before upload, then downscale a 1600x900 photo <= 1200 px
    const oversizedPayload = Buffer.alloc(15 * 1024 * 1024 + 1024);
    await page.locator('input[type="file"]').setInputFiles({
      name: "huge.jpg",
      mimeType: "image/jpeg",
      buffer: oversizedPayload,
    });
    await expect(
      page.getByText("That photo is too large. Choose an image under 15 MB."),
    ).toBeVisible();

    await page.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 900;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#58cc02";
        ctx.fillRect(0, 0, 1600, 900);
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Failed generating canvas PNG");
      const file = new File([blob], "palak-large.png", { type: "image/png" });
      const input = document.querySelector<HTMLInputElement>('input[type="file"]');
      if (!input) throw new Error("Missing file input");
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await expect(page.getByRole("button", { name: "Replace photo" })).toBeVisible();

    // Dish name + ingredients (Enter appends and focuses next row)
    await page.getByLabel(/Dish name/i).fill("Palak Paneer");
    const firstIngInput = page.getByPlaceholder("Ingredient 1 (e.g. Paneer)");
    await firstIngInput.fill("Paneer");
    await page.getByLabel("Quantity for ingredient 1").fill("200");
    await firstIngInput.press("Enter");

    const secondIngInput = page.getByPlaceholder("Ingredient 2 (e.g. Paneer)");
    await expect(secondIngInput).toBeFocused();
    await secondIngInput.fill("Spinach");
    await page.getByLabel("Quantity for ingredient 2").fill("300");

    await page.getByRole("button", { name: "Add ingredient" }).click();
    const thirdIngInput = page.getByPlaceholder("Ingredient 3 (e.g. Paneer)");
    await thirdIngInput.fill("Turmeric");
    await page
      .getByRole("radiogroup", { name: "Unit for ingredient 3" })
      .getByRole("radio", { name: "pinch" })
      .click();
    await expect(page.getByText("a pinch")).toBeVisible();

    // Duplicate ingredient notice check (non-blocking), then remove duplicate row
    await page.getByRole("button", { name: "Add ingredient" }).click();
    await page.getByPlaceholder("Ingredient 4 (e.g. Paneer)").fill("Paneer");
    await page.getByLabel("Quantity for ingredient 4").fill("50");
    await expect(page.getByText(/appears twice\. They'll be added together\./i)).toBeVisible();
    await page.getByRole("button", { name: "Remove ingredient 4" }).click();

    await page.getByLabel(/Instructions/i).fill("Blend spinach.\nSimmer paneer gently.");
    await page.getByLabel(/YouTube link/i).fill("https://youtu.be/dQw4w9WgXcQ");
    await expect(page.getByText("Video preview")).toBeVisible();

    await page.getByRole("button", { name: "Save dish" }).first().click();
    await expect(page).toHaveURL(/\/dishes\/[0-9a-f-]+$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Palak Paneer" })).toBeVisible();

    // 4. Verify S6 Dish Detail: photo loaded (<= 1200 px downscaled), PeopleToggle scaling, pinch invariant, plain-text instructions & YouTube facade
    const detailPhoto = page.locator("img[alt='Palak Paneer']");
    await expect(detailPhoto).toBeVisible();
    const photoWidth = await detailPhoto.evaluate((img: HTMLImageElement) => img.naturalWidth);
    expect(photoWidth).toBeGreaterThan(0);
    expect(photoWidth).toBeLessThanOrEqual(1200);

    await page.getByRole("radio", { name: "3", exact: true }).click();
    await expect(page.getByText("For 3 people")).toBeVisible();
    await expect(page.getByText("600 g")).toBeVisible();
    await expect(page.getByText("900 g")).toBeVisible();
    await expect(page.getByText("a pinch")).toBeVisible();

    // Check YouTube facade tap swaps to youtube-nocookie iframe
    await page.getByRole("button", { name: /Play Palak Paneer video on YouTube/i }).click();
    await expect(
      page.locator('iframe[src*="youtube-nocookie.com/embed/dQw4w9WgXcQ"]'),
    ).toBeVisible();

    // 5. Create second dish ("Garlic Oats") & check ingredient autocomplete + S5 zero-network search + Match Any/All + URL reload
    await page.goto("/dishes/new");
    await page.getByLabel(/Dish name/i).fill("Garlic Oats");
    await page.getByRole("button", { name: "Light Meal", exact: true }).click();
    const ing1 = page.getByPlaceholder("Ingredient 1 (e.g. Paneer)");
    await ing1.fill("Pan");
    await expect(page.getByRole("option", { name: /Paneer/i })).toBeVisible();
    await ing1.fill("Garlic");
    await page.getByLabel("Quantity for ingredient 1").fill("2");
    await page
      .getByRole("radiogroup", { name: "Unit for ingredient 1" })
      .getByRole("radio", { name: "pcs" })
      .click();
    await page.getByRole("button", { name: "Save dish" }).first().click();
    await expect(page).toHaveURL(/\/dishes\/[0-9a-f-]+$/, { timeout: 15_000 });

    await page.goto("/dishes");
    await expect(page.getByText("Palak Paneer")).toBeVisible();
    await expect(page.getByText("Garlic Oats")).toBeVisible();
    await page.waitForLoadState("networkidle");

    // Monitor network requests while typing instant search ("spinach") -> MUST be 0 API/search RSC calls
    let apiOrSearchRequests = 0;
    const listener = (req: { url: () => string; headers: () => Record<string, string> }) => {
      const url = req.url();
      const isPrefetch = req.headers()["next-router-prefetch"] === "1";
      if (isPrefetch) return;
      if (url.includes("/api/v1/dishes") || (url.includes("/dishes") && url.includes("q="))) {
        apiOrSearchRequests += 1;
      }
    };
    page.on("request", listener);

    const searchBox = page.getByRole("searchbox", { name: /Search dishes or ingredients/i });
    await searchBox.fill("spinach");
    await expect(page.getByText("Palak Paneer")).toBeVisible();
    await expect(page.getByText("Garlic Oats")).toHaveCount(0);
    await expect(page.getByText("Has Spinach")).toBeVisible();
    await expect(page.getByLabel("Sort dishes")).toBeDisabled();
    expect(apiOrSearchRequests).toBe(0);
    page.off("request", listener);

    // URL survival across full browser reload
    await page.reload();
    await expect(page.getByText("Palak Paneer")).toBeVisible();
    await expect(page.getByText("Garlic Oats")).toHaveCount(0);

    // Clear search and test multi-tag Match: Any vs All
    await page.getByRole("button", { name: "Clear search" }).click();
    await page.getByRole("button", { name: "Heavy Meal", exact: true }).click();
    await page.getByRole("button", { name: "Light Meal", exact: true }).click();
    await expect(page.getByText("Match:")).toBeVisible();
    await expect(page.getByText("Palak Paneer")).toBeVisible();
    await expect(page.getByText("Garlic Oats")).toBeVisible();

    await page.getByRole("radio", { name: "All" }).click();
    await expect(page.getByRole("heading", { name: "No dishes match" })).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page.getByText("Palak Paneer")).toBeVisible();

    // Verify 360px / 768px / 1280px responsive grid overflow
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    // 6. Edit Palak Paneer (clear instructions & YouTube link) -> Delete dish cleanly
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("link", { name: /Palak Paneer/i }).click();
    await expect(page).toHaveURL(/\/dishes\/[0-9a-f-]+$/);
    await page.getByRole("button", { name: "Edit" }).click();
    await expect(page).toHaveURL(/\/dishes\/[0-9a-f-]+\/edit$/);

    await page.getByLabel(/Instructions/i).fill("");
    await page.getByLabel(/YouTube link/i).fill("");
    await page.getByRole("button", { name: "Save dish" }).first().click();
    await expect(page).toHaveURL(/\/dishes\/[0-9a-f-]+$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Instructions" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Video" })).toHaveCount(0);

    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete dish" }).click();
    await expect(page).toHaveURL(/\/dishes$/, { timeout: 15_000 });
    await expect(page.getByText("Palak Paneer")).toHaveCount(0);

    // Clean up E2E test account cleanly via Settings
    await page.goto("/settings");
    await page.getByRole("button", { name: "Delete account" }).click();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await page.getByRole("button", { name: "Delete my account" }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
  });
});
