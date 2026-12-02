import { expect, test } from "@playwright/test";
import { SYSTEM_TAG_IDS } from "@/lib/constants";

test.describe("Phase 8 Cross-User Isolation, Deletion Resilience & 16-Screen A11y Sweep", () => {
  test("enforces cross-user 404 isolation in browser and ON DELETE SET NULL resilience on scheduled dishes", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const contextA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const contextB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const emailA = `e2e-phase8-a-${suffix}@example.com`;
    const emailB = `e2e-phase8-b-${suffix}@example.com`;
    const password = "KitchenPassword123";

    // 1. User A signs up and seeds 2 dishes + template + active Day plan
    await pageA.goto("/signup");
    await pageA.getByLabel(/^Email$/i).fill(emailA);
    await pageA.getByLabel(/^Password$/i).fill(password);
    await pageA.getByRole("button", { name: "Create account" }).click();
    await expect(pageA).toHaveURL(/\/dishes/, { timeout: 15_000 });

    const { dishDeleteId, planId } = await pageA.evaluate(
      async ({ heavyTag, lightTag }) => {
        const postDish = async (
          name: string,
          tagIds: string[],
          ingredients: Array<{ name: string; quantity: number | null; unit: string }>,
        ) => {
          const res = await fetch("/api/v1/dishes", {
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
          const body = (await res.json()) as { data: { id: string } };
          return body.data.id;
        };

        const dDelete = await postDish(
          "Spiced Lentil Curry",
          [heavyTag],
          [
            { name: "Lentils", quantity: 150, unit: "g" },
            { name: "Salt", quantity: null, unit: "pinch" },
          ],
        );
        await postDish("Avocado Toast", [lightTag], [{ name: "Bread", quantity: 2, unit: "pcs" }]);

        const tmplRes = await fetch("/api/v1/templates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Phase 8 Isolation Template",
            tagIds: [heavyTag, lightTag],
          }),
        });
        const tmplBody = (await tmplRes.json()) as { data: { id: string } };

        const planRes = await fetch("/api/v1/plans/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            timeframe: "day",
            startDate: "2026-12-04",
            templateId: tmplBody.data.id,
            peopleCount: 1,
            name: "User A Plan",
          }),
        });
        const planBody = (await planRes.json()) as { data: { plan: { id: string } } };

        return { dishDeleteId: dDelete, planId: planBody.data.plan.id };
      },
      { heavyTag: SYSTEM_TAG_IDS.HEAVY_MEAL, lightTag: SYSTEM_TAG_IDS.LIGHT_MEAL },
    );

    // 2. User B logs in via isolated browser context and gets 404 across pages & APIs (NN-01)
    await pageB.goto("/signup");
    await pageB.getByLabel(/^Email$/i).fill(emailB);
    await pageB.getByLabel(/^Password$/i).fill(password);
    await pageB.getByRole("button", { name: "Create account" }).click();
    await expect(pageB).toHaveURL(/\/dishes/, { timeout: 15_000 });

    const dishApiStatus = await pageB.evaluate(async (id) => {
      const res = await fetch(`/api/v1/dishes/${id}`);
      return res.status;
    }, dishDeleteId);
    expect(dishApiStatus).toBe(404);

    const groceryApiStatus = await pageB.evaluate(async (id) => {
      const res = await fetch(`/api/v1/plans/${id}/grocery`);
      return res.status;
    }, planId);
    expect(groceryApiStatus).toBe(404);

    await pageB.goto(`/dishes/${dishDeleteId}`);
    await expect(pageB.getByText("404")).toBeVisible();

    await pageB.goto(`/plans/${planId}`);
    await expect(pageB.getByText("404")).toBeVisible();

    await pageB.goto(`/plans/${planId}/groceries`);
    await expect(pageB.getByText("404")).toBeVisible();

    // 3. User A deletes scheduled dish -> warns about active slot, slot becomes empty (ON DELETE SET NULL), groceries recalculate
    await pageA.goto(`/dishes/${dishDeleteId}`);
    await expect(pageA.getByRole("heading", { name: "Spiced Lentil Curry" })).toBeVisible();
    await pageA.getByRole("button", { name: "Delete" }).click();
    await expect(
      pageA.getByText("It's used in 1 planned meal. Those meals will become empty."),
    ).toBeVisible();
    await pageA.getByRole("button", { name: "Delete dish" }).click();
    await expect(pageA).toHaveURL(/\/dishes$/, { timeout: 15_000 });

    await pageA.goto(`/plans/${planId}`);
    await expect(pageA.getByText("Avocado Toast").locator("visible=true").first()).toBeVisible();
    await expect(pageA.getByText("No meal picked").locator("visible=true").first()).toBeVisible();
    await expect(pageA.getByText(/1 meal is empty\./i)).toBeVisible();

    await pageA.getByRole("tab", { name: "Groceries" }).click();
    await expect(pageA).toHaveURL(`/plans/${planId}/groceries`);
    await expect(pageA.getByText("Bread")).toBeVisible();
    await expect(pageA.getByText("Lentils")).toHaveCount(0);
    await expect(pageA.getByText("Salt (pinch)")).toHaveCount(0);

    // 4. Clean up both test users via Settings
    for (const p of [pageB, pageA]) {
      await p.goto("/settings");
      await p.getByRole("button", { name: "Delete account" }).click();
      await p.getByLabel("Type DELETE to confirm").fill("DELETE");
      await p.getByRole("button", { name: "Delete my account" }).click();
      await expect(p).toHaveURL(/\/login/, { timeout: 15_000 });
    }

    await contextB.close();
    await contextA.close();
  });

  test("sweeps all 16 screens at 360/768/1280px for zero overflow, single h1, 44px buttons, Esc focus return, and reduced motion", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const email = `e2e-phase8-a11y-${suffix}@example.com`;
    const password = "KitchenPassword123";

    // Public auth & 404 routes across 360 / 768 / 1280 px
    for (const route of ["/login", "/signup", "/forgot-password", "/missing-route-404"]) {
      await page.goto(route);
      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate(
          () =>
            new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
        );
        const audit = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          h1Count: document.querySelectorAll("h1").length,
          nestedInteractive: document.querySelectorAll("a button, button a").length,
        }));
        expect(audit.overflow).toBe(false);
        expect(audit.h1Count).toBe(1);
        expect(audit.nestedInteractive).toBe(0);
      }
    }

    // Verify /reset-password cleanly redirects unauthenticated session -> /forgot-password
    await page.goto("/reset-password");
    await expect(page).toHaveURL(/\/forgot-password/);

    // Sign up & seed 1 dish + 1 template + 1 plan
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/signup");
    await page.getByLabel(/^Email$/i).fill(email);
    await page.getByLabel(/^Password$/i).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/dishes/, { timeout: 15_000 });

    const seeded = await page.evaluate(
      async ({ heavyTag }) => {
        const dRes = await fetch("/api/v1/dishes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Chana Masala",
            instructions: "Simmer spices.",
            youtubeUrl: null,
            tagIds: [heavyTag],
            ingredients: [
              { name: "Chickpeas", quantity: 200, unit: "g" },
              { name: "Salt", quantity: null, unit: "pinch" },
            ],
          }),
        });
        const dBody = (await dRes.json()) as { data: { id: string } };

        const tListRes = await fetch("/api/v1/templates");
        const tListBody = (await tListRes.json()) as { data: Array<{ id: string }> };
        const templateId = tListBody.data[0]!.id;

        const pRes = await fetch("/api/v1/plans/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            timeframe: "week",
            startDate: "2026-12-05",
            templateId,
            peopleCount: 1,
            name: "A11y Week Plan",
          }),
        });
        const pBody = (await pRes.json()) as { data: { plan: { id: string } } };

        return { dishId: dBody.data.id, templateId, planId: pBody.data.plan.id };
      },
      { heavyTag: SYSTEM_TAG_IDS.HEAVY_MEAL },
    );

    const authenticatedRoutes = [
      "/dishes",
      "/dishes/new",
      `/dishes/${seeded.dishId}`,
      `/dishes/${seeded.dishId}/edit`,
      "/plans",
      "/plans/new",
      `/plans/${seeded.planId}`,
      `/plans/${seeded.planId}/groceries`,
      "/groceries",
      "/templates",
      "/templates/new",
      `/templates/${seeded.templateId}`,
      "/tags",
      "/settings",
    ];

    for (const route of authenticatedRoutes) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");

      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate(
          () =>
            new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
        );
        const audit = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth > window.innerWidth;
          const culprits = overflow
            ? Array.from(document.querySelectorAll("*"))
                .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 0.5)
                .slice(0, 5)
                .map((el) => {
                  const r = el.getBoundingClientRect();
                  const txt = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 20);
                  return `${el.tagName}("${txt}")[${Math.round(r.left)}..${Math.round(r.right)}/${window.innerWidth}/${document.documentElement.scrollWidth}]`;
                })
            : [];
          const h1Count = document.querySelectorAll("h1").length;
          const nestedInteractive = document.querySelectorAll("a button, button a").length;

          const tinyButtons: string[] = [];
          if (window.innerWidth <= 400) {
            for (const btn of Array.from(document.querySelectorAll<HTMLButtonElement>("button"))) {
              const target = btn.closest("label") ?? btn;
              const rect = target.getBoundingClientRect();
              if (rect.width === 0 || rect.height === 0) continue;
              const style = getComputedStyle(target);
              if (style.display === "none" || style.visibility === "hidden") continue;
              if (rect.width < 43.5 || rect.height < 43.5) {
                tinyButtons.push(
                  `${btn.innerText.trim() || btn.getAttribute("aria-label") || "unnamed"}(${Math.round(rect.width)}x${Math.round(rect.height)})`,
                );
              }
            }
          }

          return { overflow, culprits, h1Count, nestedInteractive, tinyButtons };
        });

        expect(
          audit.overflow,
          `Overflow on ${route} at ${width}px: ${audit.culprits.join(", ")}`,
        ).toBe(false);
        expect(audit.h1Count, `h1 count on ${route} at ${width}px`).toBe(1);
        expect(audit.nestedInteractive, `Nested interactive on ${route}`).toBe(0);
        expect(audit.tinyButtons, `Buttons < 44px on ${route} at ${width}px`).toEqual([]);
      }
    }

    // Verify prefers-reduced-motion: reduce collapses transitions/animations to <= 0.01ms
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/plans/${seeded.planId}/groceries`);
    const reducedTransitionMs = await page.evaluate(() => {
      const btn = document.querySelector("button");
      if (!btn) return null;
      return getComputedStyle(btn).transitionDuration;
    });
    expect(reducedTransitionMs).toMatch(/^(0s|0\.00001s|1e-05s)$/);

    // Verify Esc restores focus cleanly to menu trigger on PlanCard menu -> Rename dialog
    await page.goto("/plans");
    const cardMenuBtn = page.getByRole("button", { name: "Actions for A11y Week Plan" });
    await cardMenuBtn.click();
    await page.getByRole("menuitem", { name: "Rename" }).click();
    await expect(page.getByRole("heading", { name: "Rename plan" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(cardMenuBtn).toBeFocused();

    // Clean up test account via Settings
    await page.goto("/settings");
    await page.getByRole("button", { name: "Delete account" }).click();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await page.getByRole("button", { name: "Delete my account" }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });

    await context.close();
  });
});
