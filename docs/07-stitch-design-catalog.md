# 07 — Google Stitch Design Catalog (`#1–#37`)

Status: v1 · Owner: design / frontend · Companion docs: `AGENTS.md`, `01` product, `04` UI, `decisions-log.md`.
This document registers all **37 Google Stitch screens** (`#1–#37`) as visual references for Phases 3–8 and defines exactly which screens to reference, fix in code, or exclude.

---

## 1. Precedence and visual override rules

1. **`AGENTS.md` and `docs/01–04` (plus `docs/decisions-log.md`) are the final authority.** Stitch screens are visual layout and *Tactile Kitchen* aesthetic references only.
2. **Strip hallucinations in code:** Any feature, field, button, or copy in a Stitch frame that conflicts with `AGENTS.md` §7–8 (`NN-*`, "Do Not Build") or `docs/01–04` **must be stripped or corrected** per §2 below.
3. **Brand constant (`AGENTS.md` §1):** Display only `APP_NAME = "YouChoose"` (imported from `src/lib/constants.ts`). Strip any stray legacy or alternate brand labels from Stitch outputs.
4. **WCAG AA button contrast (`04` §2 & §10):** Buttons with bright `#58CC02` Leaf fill **always** use dark forest green `#0F2E00` text/icons (never white text on `#58CC02`). Sky `#1CB0F6` uses `#06283D`; Sun `#FFC800` uses `#3A2B00`; Danger confirm `#D92F2F` uses white `#FFFFFF`.
5. **Light theme & zero progression (`NN-10`):** Light theme only (`#FFFFFF` / `#F7F7F7`). Zero XP bars, streaks, hearts, gems, badges, stats bars, or celebration screens.

---

## 2. Master 37-Screen Registry (`#1–#37`)

Status legend:
- **KEEP — Clean:** Visual layout and content align with `01`–`04` (apply standard brand/token checks).
- **KEEP — Apply Fixes in Code:** Use visual structure, stripping/replacing listed items during implementation.
- **ARCHIVE — Do Not Use:** Conflicts with core architecture/guardrails or is superseded; never reference in code.

| # | Stitch Title | SoT Mapping | Target Phase | Status | Required Strip / Fix Notes |
|---|---|---|---|---|---|
| **1** | Day Plan — Groceries (1 Person) | `S11` (1p state) | Phase 7 | **KEEP — Clean** | Keep `"Got it (n)"` expanded by default (`01` S11). |
| **2** | Week Plan — Groceries (2 People Scaled) | `S11` (2p + dual-unit + `pinch`) | Phase 7 | **KEEP — Clean** | Canonical `S11` reference: dual-unit rows separate (`NN-05`), `Salt (pinch)` once unscaled (`NN-06`). |
| **3** | Month Plan — Groceries (4+ People with Stepper) | `S11` (`4+` stepper `4–20`) | Phase 7 | **KEEP — Apply Fixes in Code** | Canonical `4+` stepper reference; keep unfilled-slot warning banner on `S10` Schedule (not `S11`) and `"Got it"` expanded. |
| **4** | Week Plan — Groceries | `S11` (duplicate) | — | **ARCHIVE — Do Not Use** | Hallucinated aisle/category filters, recipe attribution tags, progress bar, manual add, bulk complete. |
| **5** | Meal Plans — Card Action Sheet | `S8` mobile overflow sheet | Phase 6 | **KEEP — Apply Fixes in Code** | Visual sheet shell only; strip `"Duplicate into an upcoming week"` and render **`Open, Rename, Delete`**. |
| **6** | Meal Plans — List View | `S8` (`/plans`) | Phase 6 | **KEEP — Apply Fixes in Code** | Strip timeframe filter pills, `"active"` badge, quick-grocery button; match `S8` fields (`"{n} people"`, `"{filled} planned · {empty} empty"`). |
| **7** | Month Plan — Edit | `S10` (Month) | — | **ARCHIVE — Do Not Use** | Buffered Save/Cancel bar conflicts with `03` §6.6 immediate persistence and `DEC-002`. |
| **8** | Month Plan — View | `S10` (Month View reference) | Phase 6 | **KEEP — Apply Fixes in Code** | Strip top stats bar and Breakfast/Lunch/Dinner labels; use slot `TagChip`s + `DEC-002` View/Edit toggle; desktop uses `04` §5.6 `"Days 1–7"` day rows. |
| **9** | Week Plan — Edit | `S10` (Week) | — | **ARCHIVE — Do Not Use** | Buffered Save/Discard bar conflicts with `03` §6.6 immediate persistence and `DEC-002`. |
| **10** | Week Plan — View | `S10` (Week) | — | **ARCHIVE — Do Not Use** | Superseded by `#32` + `DEC-002`. |
| **11** | Day Plan — Edit | `S10` (Day) | — | **ARCHIVE — Do Not Use** | Hardcoded Breakfast/Lunch/Dinner + buffered Save bar conflict with `03` §6.6 and `DEC-002`. |
| **12** | Day Plan — View | `S10` (Day View reference) | Phase 6 | **KEEP — Apply Fixes in Code** | Strip Breakfast/Lunch/Dinner, timeline timestamps, and per-slot serving counts; use slot `TagChip`s, plan-level `"{n} people"`, and `DEC-002` toggle. |
| **13** | Dish Detail · Empty Draft Recipe | `S7` (`/dishes/new` starter state) | Phase 5 | **KEEP — Apply Fixes in Code** | Treat as `S7` empty New Dish form (not `S6` Dish Detail); enforce `01` S7 field rules. |
| **14** | Plan Schedule · Empty Recipe Pool | `S8` / `S9` (0-dishes state) | Phase 6 | **KEEP — Apply Fixes in Code** | Enforce `04` §9.2 copy: `"Add a few dishes first"` / `"Plans are built from your dishes."` + `"Add dish"`. |
| **15** | Dishes · No Dishes Saved | `S5` (0-dishes empty state) | Phase 5 | **KEEP — Apply Fixes in Code** | Strip illustration/mascot and `"import starter recipes"`; use 96 px `tint` tile + `40 px` icon, `"Add your first dish"`, and `"Add dish"`. |
| **16** | Empty States Suite 2 · YouChoose | `S5`, `S10`, `S11` empty cues | Phases 5–7 | **KEEP — Apply Fixes in Code** | Reference visual layout for empty groceries/search/slots only; strip `"Cleared history"` and `"Initial setup"`. |
| **17** | Empty & Filter States · YouChoose Mobile | `S5` (`"No dishes match"`) | Phase 5 | **KEEP — Apply Fixes in Code** | Replace dietary/meal-filter copy with `"No dishes match"` / `"Try a different word or remove a tag filter."` / `"Clear filters"`. |
| **18** | More Sheet & Modal States · YouChoose | `AppShell` More sheet + `S7` inline `+ New tag` | Phases 3, 5 | **KEEP — Clean** | More sheet items: `Templates · Tags · Settings · Sign out`; inline tag modal uses 8-hue `ColorSwatchPicker`. |
| **19** | Settings · YouChoose | `S16` (`/settings`) | Phase 3 | **KEEP — Apply Fixes in Code** | **Major content fix:** strip household servings, dietary restrictions, unit preferences, notifications; build strictly `Display name` + `Save name`, read-only `Email`, `Send password reset email`, `Sign out`, and `Danger zone: Delete account`. |
| **20** | Tags Manager · YouChoose | `S15` (`/tags`) | Phase 4 | **KEEP — Apply Fixes in Code** | Strip dietary/prep tags; split into **Built-in** (6 locked system tags with lock icon, no edit/delete) and **Your tags** (custom tags). |
| **21** | Template Editor · YouChoose | `S14` (`/templates/new`, `[id]`) | Phase 4 | **KEEP — Apply Fixes in Code** | Redesign content to **1-day ordered tag slots** (1–12), `↑`/`↓`/`✕` buttons (**no drag handles**), grouped summary line, `"Use as my default"` switch. |
| **22** | Templates · YouChoose | `S13` (`/templates`) | Phase 4 | **KEEP — Apply Fixes in Code** | Redesign from weekly/monthly gallery + favorites to user's personal daily templates + `"Default"` badge + `⋯` menu (`Edit, Make default, Delete`). |
| **23** | New Plan · YouChoose | `S9` (`/plans/new`) | Phase 6 | **KEEP — Apply Fixes in Code** | Strip `"generation mode preferences"`; add live per-slot Pool Preview (0/1-dish warnings), local `Start date`, and auto-name placeholder. |
| **24** | Plans · YouChoose | `S8` (conflicting hub) | — | **ARCHIVE — Do Not Use** | Invented archives and duplicate top-level nav hub inside `/plans`; use fixed `#6` instead. |
| **25** | Edit Dish · YouChoose | `S7` (`/dishes/new`, `[id]/edit`) | Phase 5 | **KEEP — Apply Fixes in Code** | Ensure 4-way `g \| ml \| pcs \| pinch` picker, quantity hidden/`"a pinch"` for `pinch`, plain-text instructions, photo `Replace`/`Remove`, autocomplete, duplicate warning, YouTube URL. |
| **26** | Forgot Password · YouChoose | `S3` (`/forgot-password`) | Phase 3 | **KEEP — Apply Fixes in Code** | Add post-submit `"If an account exists, we've sent a link"` banner (`01` S3). |
| **27** | Reset Password · YouChoose | `S4` (`/reset-password`) | Phase 3 | **KEEP — Apply Fixes in Code** | Simplify password complexity rules to `"Use at least 8 characters."` + confirm match (`01` S4). |
| **28** | Sign Up · YouChoose | `S2` (`/signup`) | Phase 3 | **KEEP — Apply Fixes in Code** | Strip terms/privacy disclosures & profile-setup handoff; add `"Continue with Google"`, optional `Display name`, and `"Check your inbox"` panel. |
| **29** | Login · YouChoose | `S1` (`/login`) | Phase 3 | **KEEP — Apply Fixes in Code** | Add `"Continue with Google"` button and unconfirmed-email resend inline state (`01` S1). |
| **30** | Dish Detail · Palak Paneer | `S6` (`/dishes/[id]`) | Phase 5 | **KEEP — Apply Fixes in Code** | Strip `prep time` & numbered cook-mode steps; add `Servings` `PeopleToggle`, `pcs` + `"a pinch"`, `YouTubeFacade`, `Edit`/`Delete`. |
| **31** | Gross Grocery List | `S11` (duplicate) | — | **ARCHIVE — Do Not Use** | Hallucinated supermarket aisle grouping & instant sharing links (`AGENTS.md` §8). |
| **32** | Plan Schedule · Week of 1 Dec | `S10` (`/plans/[id]` Schedule tab) | Phase 6 | **KEEP — Apply Fixes in Code** | Replace Breakfast/Lunch/Dinner with slot `TagChip`s; strip status indicators; add `Schedule \| Groceries` tabs, empty-slots banner + `"Fill empty slots"`, `⋯` menus, `+ Add meal`, `DEC-001` Download Plan, `DEC-002` Edit toggle. |
| **33** | Your Dishes · Recipe Dictionary | `S5` (`/dishes`) | Phase 5 | **KEEP — Apply Fixes in Code** | Strip `prep time` & card Edit/Plan buttons; add `"Has {ingredient}"`, `Match: Any \| All`, `A–Z \| Newest \| Best match` sort, `Soup` placeholder. |
| **34** | Design System: Tactile Kitchen | `04` Tokens & Primitives | Phase 3 | **KEEP — Clean** | Enforce `#0F2E00` dark ink on `#58CC02` Leaf buttons (never white text on bright green). |
| **35** | Swap Dish Picker (`SwapDishPicker`) | `S10` Slot Swap Sheet / Dialog | Phase 6 | **KEEP — Clean** | Canonical `#35` (enforce `APP_NAME = "YouChoose"`; strip any non-YouChoose label from Stitch). |
| **36** | 404 / Not Found Screen | Global `not-found.tsx` & `S6`/`S10` 404 | Phases 3, 5, 6 | **KEEP — Clean** | Canonical `#36` (enforce `APP_NAME = "YouChoose"` and `#0F2E00` on `#58CC02`; strip any non-YouChoose label). |
| **37** | Top-Level Groceries Empty State | `S12` (`/groceries` with 0 plans) | Phase 7 | **KEEP — Clean** | Canonical `#37` (wire primary CTA to `/plans/new`, or `/dishes/new` with `S8` copy when user also has 0 dishes). |

---

## 3. Detailed Visual Specs for `#35–#37`

### `#35` — Swap Dish Picker (`SwapDishPicker` Bottom Sheet over `S10`)
- **Maps to:** `S10` Plan Schedule slot picker (`Phase 6`).
- **Desktop vs. Mobile (`04` §4.8):** Bottom sheet (`< 768 px`) / centered `480 px` `Dialog` (`≥ 768 px`).
- **Visual Spec:**
  - Dimmed `#000000/40` backdrop scrim with `S10` schedule subtly visible above.
  - Tactile bottom sheet: `28 px` top corner radius, crisp `2 px` solid border, rounded tactile grab-handle bar.
  - Header: Bold `"Pick a dish"` title + `"For Light Meal · Mon, Dec 1"` subtitle + tactile `✕` close button (`44×44 px` target).
  - Search: Chunky `2 px`-bordered pill search input (`filterDishes()` instant local search).
  - Filters & Override: Horizontal tag filter pills with the slot's tag (`Light Meal`) active by default, paired with a **`"Show all dishes"`** toggle row (`"Show recipes outside Light Meal"`), defaulting ON automatically when the tag pool is empty (`01` S10).
  - Selectable dish rows (`48 px` square thumbnails):
    - *Poha* (`48 px` photo, `Light Meal` tag, green `Current` badge)
    - *Moong Dal Chilla* (`48 px` photo, `Light Meal` tag)
    - *Oats Upma* (`48 px` pastel tile with crisp line `Soup` icon fallback, `Light Meal` tag)
    - *Paneer Bhurji Toast* (`48 px` photo, `Light Meal` tag, subtle `"Has paneer"` ingredient-match hint)
  - Empty pool state (`04` §9.2): `"No dishes with this tag"` / `"Turn on \"Show all dishes\" to pick any dish."`

### `#36` — 404 / Not Found Screen (`not-found.tsx`)
- **Maps to:** Global `src/app/not-found.tsx` and missing resource states on `S6` (`/dishes/[id]`) & `S10` (`/plans/[id]`) (`Phases 3, 5, 6`).
- **Visual Spec:**
  - Top App Bar: Tactile `←` Back icon button and `APP_NAME` (`"YouChoose"`) branding (strip any stray placeholder app name).
  - Centered zero-clutter block: `96 px` rounded-square pastel tile with crisp `40 px` line icon (zero mascots), muted `"404"` pill badge, bold heading `"Dish not found"` (parameterized for `"Plan not found"` or `"Page not found"` by route), 2-line body `"This dish may have been deleted, or the link is no longer valid."`, primary 3D tactile green button `"Back to Dishes"` (`#58CC02` fill, `#0F2E00` dark green ink, `2 px` border, `4 px` hard depth shadow), and secondary tactile button `"Go to Plans"` directly below.
  - Persistent 4-tab bottom nav (`Dishes · Plans · Groceries · More`) on mobile within `(app)` shell.

### `#37` — Top-Level Groceries Empty State (`S12`)
- **Maps to:** `S12` `/groceries` empty state when the user has 0 plans (`Phase 7`). *(When the user has ≥ 1 plan, `/groceries` redirects server-side to `/plans/{mostRecentlyUpdatedPlanId}/groceries`.)*
- **Visual Spec:**
  - Top App Bar: Bold, uncluttered `"Groceries"` title (no people toggle, search bar, or filters).
  - Centered empty state: `96 px` rounded mint pastel tile (`#E5F8CC` / `#D4F7EE`) with crisp `40 px` `ShoppingBasket` line icon (zero mascots), bold heading `"No meal plan yet"`, concise copy `"Generate a Day, Week, or Month plan and your gross grocery list will appear here automatically."`, and primary 3D tactile green button `"Create meal plan"` (`#58CC02` fill, `#0F2E00` dark ink, `4 px` depth drop) routing to `/plans/new` (or `/dishes/new` with `"Add a few dishes first"` per `01` S8 when user has 0 dishes).
  - Persistent 4-tab bottom nav with `Groceries` actively highlighted in Leaf green on `/groceries` itself.

---

## 4. Archive Blocklist (Do Not Reference in Code)

Never pull layout cues, buttons, copy, or data fields from these **7 archived screens**:

| # | Archived Screen | Reason Blocked |
|---|---|---|
| **#4** | Week Plan — Groceries | Violates `AGENTS.md` §8 & `NN-08`/`NN-10`: adds supermarket categories, recipe attribution, progress bars, manual item add, bulk complete. |
| **#7** | Month Plan — Edit | Buffered Save/Cancel bar conflicts with `03` §6.6 immediate slot mutations and `DEC-002`. |
| **#9** | Week Plan — Edit | Buffered Save/Discard bar conflicts with `03` §6.6 immediate slot mutations and `DEC-002`. |
| **#10** | Week Plan — View | Superseded by `#32` + `DEC-002`. |
| **#11** | Day Plan — Edit | Hardcoded Breakfast/Lunch/Dinner + buffered Save bar conflict with `01` S10, `03` §6.6, and `DEC-002`. |
| **#24** | Plans · YouChoose | Conflicting hub inventing archives and duplicating top-level nav (`04` §6.1); use fixed `#6`. |
| **#31** | Gross Grocery List | Violates `AGENTS.md` §8: supermarket aisle grouping and sharing links. |

---

## 5. Phase-by-Phase Reference Map

| Implementation Phase | Stitch Screens to Consult | Build Strictly From `docs/04` (No Stitch Frame Needed) |
|---|---|---|
| **Phase 3** (Shell, Auth, Settings) | `#34`, `#29`, `#28`, `#26`, `#27`, `#19` (fixes), `#18`, `#36` | Desktop `248 px` sidebar & `88 px` tablet rail (`04` §6.2), `"Continue with Google"` buttons, `"Check your inbox"` panel, `DeleteAccountDialog` (`DELETE` confirm), `error.tsx`. |
| **Phase 4** (Tags & Templates) | `#20` (fixes), `#22` (fixes), `#21` (fixes) | `TagDialog` (8-hue swatch picker), `DeleteTagDialog`, `TagInUseDialog` (`409` template list), `DeleteTemplateDialog`, `↑/↓/✕` template slot ordering (`04` §7.9). |
| **Phase 5** (Dictionary & Dishes) | `#33` (fixes), `#15` (fixes), `#17` (fixes), `#16`, `#30` (fixes), `#25` (fixes), `#13` (fixes), `#18`, `#36` | `1280 px` 4-col grid & 2-col Dish Detail/Form (`04` §7.2–7.4), `Match: Any \| All` toggle, `Servings` `PeopleToggle`, `YouTubeFacade`, ingredient `Combobox` autocomplete, duplicate warning, `DeleteDishDialog` (`plannedSlotCount`), `DiscardChangesDialog`. |
| **Phase 6** (Generator & Plans) | `#6` (fixes), `#5` (fixes), `#14` (fixes), `#23` (fixes), `#32` (fixes), `#12` (fixes), `#8` (fixes), `#35`, `#36` | `1280 px` day-row cards + Month `"Days 1–7"` headers (`04` §5.6, §7.7), `ReshuffleDialog`, `AddMealMenu`, `RenamePlanDialog`, `StartDateDialog`, `DeletePlanDialog`, `DEC-001` `.txt` Download Plan, `DEC-002` View/Edit mode toggle. |
| **Phase 7** (Gross Groceries) | `#1`, `#2`, `#3` (fixes), `#37`, `#16` | `720 px` centered desktop groceries layout (`04` §7.8), `leaf-tint` quantity-change row flash (`04` §8), `"Nothing to buy yet"` empty state when plan has 0 filled slots (`04` §9.2). |
| **Phase 8** (E2E & A11y Audit) | `#1–#37` canonical set as visual checklist | `04` §10 Accessibility checklist, `360 / 768 / 1280 px` zero-scroll check, `AGENTS.md` §8 negative-guardrail verification. |
