# Decisions Log

Dated architectural and product scope decisions resolving ambiguities or approved refinements to the v1 Source of Truth (`AGENTS.md` §2).

---

## DEC-001 — Client-Side Single-Plan `.txt` Export (Download Plan)

- **Date:** 2026-11-30
- **Status:** Approved
- **Affects:** `AGENTS.md` §8 ("Do Not Build"), `docs/01-product-spec.md` (`S10`), `docs/03-core-logic-and-api.md` (§6.8), `docs/06-implementation-roadmap.md` (Phase 6), `docs/07-stitch-design-catalog.md` (`#32`)
- **Context:** `AGENTS.md` §8 excludes *"bulk import/export, data export"* and `docs/03` §6.8 forbids `/export` API endpoints in v1. The user explicitly requested a **Download Plan** action for an open Day / Week / Month plan.
- **Decision:**
  1. Amend `AGENTS.md` §8 narrowly to allow **client-side single-plan `.txt` download only** (bulk import/export, account data export, and server `/export` endpoints remain forbidden in v1).
  2. Implement Download Plan inside `S10` (`/plans/[id]`) header `⋯` overflow menu using a pure formatter `formatPlanDownloadText(plan)` in `src/lib/domain/format.ts` (covered by unit tests in Phase 2/6) over the already-fetched `PlanDTO`.
  3. Trigger download strictly in the browser via a `text/plain` `Blob` (`{slugified-plan-name}.txt`)—zero new API routes, zero DB schema changes, and zero new dependencies.

---

## DEC-002 — Unified `/plans/[id]` Schedule with Client-Side View vs. Edit Mode Toggle

- **Date:** 2026-11-30
- **Status:** Approved
- **Affects:** `docs/01-product-spec.md` (`S10`, `F9`), `docs/04-ui-ux-design-system.md` (§5.6, §7.7), `docs/06-implementation-roadmap.md` (Phase 6), `docs/07-stitch-design-catalog.md` (`#7–#12`, `#32`, `#35`)
- **Context:** Google Stitch produced separate View (`#8`, `#10`, `#12`) and Edit (`#7`, `#9`, `#11`) plan screens with buffered Save/Cancel bars, whereas `docs/01` `S10` and `docs/03` §6.6 define one `/plans/[id]` route with immediate per-slot mutations (`PATCH /slots/:slotId`, `POST /reroll`, `DELETE /slots/:slotId`, `POST /days/:dayIndex/slots`).
- **Decision:**
  1. Keep **one canonical route `/plans/[id]` (`S10`)** and **archive `#7`, `#9`, `#10`, `#11`** (no separate `/plans/[id]/edit` routes and no buffered Save/Cancel/Discard bars).
  2. Add a client-side **`"Edit plan"` / `"Done"`** toggle control in `S10`'s plan header:
     - **View Mode (calm reading/cooking view):** Renders Day (`#12`), Week (`#32`), or Month (`#8` / `04` §5.6 day rows) slots with tag chips, dish photos, and tap-to-open recipe (`/dishes/[id]`) while hiding `+ Add meal`, slot `⋯` menus, and empty-slot edit controls.
     - **Edit Mode:** Exposes the empty-slots banner + `"Fill empty slots"`, slot `⋯` menus (`Swap dish` via `SwapDishPicker` `#35`, `Reroll` / `"Pick for me"`, `View recipe`, `Remove meal`), empty-slot tap targets, and `+ Add meal`.
  3. Every mutation inside Edit Mode **still persists immediately** via `docs/03` §6.6 atomic slot endpoints with optimistic UI updates/rollback—requiring zero schema or API changes.

---

## DEC-003 — Official Application Name Standardized to YouChoose

- **Date:** 2026-11-30
- **Status:** Approved
- **Affects:** `AGENTS.md`, `README.md`, `package.json`, `supabase/config.toml`, `src/lib/constants.ts`, `docs/01-product-spec.md`, `docs/04-ui-ux-design-system.md`, `docs/05-architecture-and-deployment.md`, `docs/06-implementation-roadmap.md`, `docs/07-stitch-design-catalog.md`
- **Context:** The application was standardized on the **YouChoose** brand across the GitHub repository, Stitch outputs, and product specs.
- **Decision:**
  1. Set `export const APP_NAME = "YouChoose";` in `src/lib/constants.ts` as the single source of truth for runtime display text (never hard-coded elsewhere in `src/`).
  2. Standardize repository/project identifiers (`package.json` `"name": "youchoose"`, `supabase/config.toml` `project_id = "youchoose"`, `README.md`, and all `docs/`).
  3. In `docs/07-stitch-design-catalog.md`, replace the prior brand-stripping rule so `"YouChoose"` is kept and any conflicting legacy brand label in Stitch mockups is stripped.

---

## DEC-004 — Remove Groceries from Global Navigation (`AppShell`)

- **Date:** 2026-12-02
- **Status:** Approved
- **Affects:** `docs/01-product-spec.md` (`F10`, `S12`), `docs/04-ui-ux-design-system.md` (§6.1, §6.2, §7.2), `docs/06-implementation-roadmap.md` (Phase 7), `src/components/features/shell/AppShell.tsx`, `src/app/(app)/groceries/page.tsx`
- **Context:** Every grocery list belongs strictly to an open meal plan. Having a top-level `Groceries` link in the global sidebar and mobile bottom bar added unnecessary chrome alongside each plan's `Schedule | Groceries` tab switcher. (`DEC-003` was already allocated above, so this refinement is logged as `DEC-004`.)
- **Decision:**
  1. Remove `Groceries` from `NAV_DESTINATIONS` in `AppShell.tsx`: desktop sidebar & tablet icon rail show `Dishes · Plans · Templates · Tags · Settings`; mobile bottom nav uses a 3-column layout (`Dishes · Plans · More`).
  2. Users reach a plan's grocery list via its `Schedule | Groceries` tab bar (`/plans/[id]/groceries`).
  3. Keep `/groceries` (`S12`) working cleanly for direct URLs and bookmarks: redirect authenticated users to `/plans/{mostRecentlyUpdatedPlanId}/groceries`, or to `/plans` when no plan exists yet.
