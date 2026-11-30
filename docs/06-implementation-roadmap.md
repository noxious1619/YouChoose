# 06 — Implementation Roadmap

Status: v1 · Owner: engineering · Companion docs: `AGENTS.md`, `01`–`05`.
Antigravity builds YouChoose strictly in the phase order below (`AGENTS.md` §6 rule 14: **1 phase = 1 branch = 1 PR**).

---

## 1. Operating rules for every phase

1. **Before writing code:** State the Phase number, branch name, and the `AC-*` / `NN-*` IDs covered. Open the referenced sections of `01`–`05`.
2. **TDD for pure logic (`AGENTS.md` §10):** In Phase 2 (and any later domain helper), write failing unit tests from `03` test vectors **first**, then implement until green.
3. **Hard phase gate:** Do not open the next phase until **every** checklist item in the current phase passes with printed command/test evidence and `pnpm check` (`lint && typecheck && test`) passes with zero warnings.
4. **HUMAN gates:** Items marked **[HUMAN]** require local tooling installation, credentials, or external dashboard access. Stop, print exact instructions for the human, and wait before proceeding with dependent verification.
5. **No scope creep:** Consult `AGENTS.md` §8 ("Do Not Build") before adding any UI element, helper, or endpoint.

---

## 2. Acceptance criteria coverage matrix

Every `AC-*` criterion from `01` §7 is explicitly gated to one or more phases:

| Acceptance IDs | Primary implementation phase | End-to-end / final audit phase |
|---|---|---|
| `AC-AUTH-01`, `AC-AUTH-02`, `AC-AUTH-03`, `AC-AUTH-04` | Phase 3 | Phase 8, Phase 9 |
| `AC-ISO-01`, `AC-ISO-02`, `AC-ISO-03` | Phase 1 (DB/RLS), Phases 4–7 (API 404) | Phase 8 |
| `AC-ISO-04` | Phase 3 (`DELETE /api/v1/me`) | Phase 8 |
| `AC-TAG-01`, `AC-TAG-02`, `AC-TAG-03`, `AC-TAG-04`, `AC-TAG-05` | Phase 1 (DB), Phase 4 (API + UI) | Phase 8 |
| `AC-DISH-01`, `AC-DISH-02`, `AC-DISH-03`, `AC-DISH-04`, `AC-DISH-05`, `AC-DISH-06`, `AC-DISH-07` | Phase 1 (DB), Phase 2 (Zod/YouTube), Phase 5 (API + UI) | Phase 8 |
| `AC-IMG-01`, `AC-IMG-02`, `AC-IMG-03`, `AC-IMG-04` | Phase 1 (Storage RLS), Phase 5 (Resize + Upload/Delete) | Phase 8, Phase 9 |
| `AC-SRCH-01`, `AC-SRCH-02`, `AC-SRCH-03`, `AC-SRCH-04`, `AC-SRCH-05`, `AC-SRCH-06`, `AC-SRCH-07`, `AC-ING-01` | Phase 2 (Domain + Vectors), Phase 5 (UI + Autocomplete) | Phase 8 |
| `AC-TPL-01`, `AC-TPL-02`, `AC-TPL-03`, `AC-TPL-04` | Phase 1 (Trigger + RPC), Phase 4 (API + UI) | Phase 8 |
| `AC-GEN-01`, `AC-GEN-02`, `AC-GEN-03`, `AC-GEN-04`, `AC-GEN-05`, `AC-GEN-06`, `AC-GEN-07`, `AC-GEN-08`, `AC-GEN-09`, `AC-GEN-10` | Phase 2 (Algorithm + Vectors), Phase 6 (API + UI) | Phase 8, Phase 9 |
| `AC-EDIT-01`, `AC-EDIT-02`, `AC-EDIT-03`, `AC-EDIT-04`, `AC-EDIT-05`, `AC-EDIT-06` | Phase 1 (`ON DELETE SET NULL`), Phase 2 (`pickReplacement`), Phase 6 (API + UI) | Phase 8 |
| `AC-GRO-01`, `AC-GRO-02`, `AC-GRO-03`, `AC-GRO-04`, `AC-GRO-05`, `AC-GRO-06`, `AC-GRO-07`, `AC-GRO-08`, `AC-GRO-09`, `AC-GRO-10` | Phase 2 (Algorithm + Vectors), Phase 7 (API + UI) | Phase 8 |
| `AC-UI-01`, `AC-UI-02`, `AC-UI-03`, `AC-A11Y-01`, `AC-A11Y-02`, `AC-A11Y-03` | Phase 3 (Design system + Shell), Phases 4–7 (Screens) | Phase 8 |
| `AC-PERF-01` | Phase 2 (Unit benchmark 500×15) | Phase 8 |
| `AC-PERF-02` | Phase 6 (Month generation timing) | Phase 9 |
| `AC-PERF-03` | Phase 5 (Lazy loading + index payload) | Phase 8 |

---

## 3. Milestone phases

### Phase 0 — Repository Scaffold, Tooling, Env, and Design Tokens

- **Branch:** `phase-0-scaffold`
- **Specs to read:** `AGENTS.md` §3–5 & §9; `04` §2, §3, §11; `05` §5–6, §7.3
- **Deliverables:**
  1. Initialize Next.js 16.x (latest 16.x patch ≥ Aug 2026 security release), React 19.2, TypeScript `strict: true`, `pnpm`, `.nvmrc` (`22`), `package.json` `engines` and all exact scripts from `AGENTS.md` §4 (`dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:int`, `test:e2e`, `db:start`, `db:stop`, `db:reset`, `db:types`, `db:push`, `check`).
  2. Configure ESLint flat config (`eslint-config-next`, max warnings `0`), Prettier, Tailwind CSS v4, Vitest (separate unit and integration configs or workspace projects), and Playwright.
  3. Create `.env.example` (`AGENTS.md` §9), `.gitignore` (ignore `.env.local`, `.next`, `playwright-report`, `test-results`), `src/lib/env.ts` (public + server Zod env validation per `05` §5.2), and `src/lib/constants.ts` (`APP_NAME = "YouChoose"`, limits from `01` §4, `UNIT_ORDER`, `TAG_COLORS`, `SYSTEM_TAG_IDS`).
  4. Configure `next.config.ts` with security headers and dynamic CSP (`05` §6.2).
  5. Initialize Supabase CLI (`supabase/config.toml`) and empty `supabase/seed.sql`.
  6. Implement `src/app/globals.css` (all `@theme` design tokens from `04` §11), `src/app/layout.tsx` (Nunito 600/700/800/900 via `next/font/google`, `<html lang="en">`), and `src/app/api/health/route.ts` (`03` §6.9).
- **[HUMAN] Prerequisite Check:** Confirm Node 22 LTS, `pnpm`, Docker Desktop, and Supabase CLI work locally.
- **Verification Checklist:**
  - [ ] `pnpm check` passes (0 lint warnings, 0 TS errors, baseline unit runner exits 0).
  - [ ] `pnpm build` succeeds cleanly.
  - [ ] `next.config.ts` returns CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
  - [ ] `GET /api/health` compiles and responds (`503` expected before Phase 1 DB migration, or `200` once DB runs).
  - [ ] `APP_NAME` is defined once in `src/lib/constants.ts` and not hard-coded elsewhere.

---

### Phase 1 — Database Schema, RLS, RPCs, and Storage (`0001`–`0007`)

- **Branch:** `phase-1-database`
- **Specs to read:** `02` (entire document, especially §2–10); `AGENTS.md` §7 (`NN-01`..`NN-09`, `NN-12`)
- **Coverage:** `AC-ISO-01`..`03`, `AC-TAG-01`..`04`, `AC-DISH-02`..`03`, `AC-TPL-01`, `AC-TPL-03`, `AC-EDIT-06` (schema & RLS guarantees)
- **Deliverables:**
  1. Write all 7 forward-only migrations in `supabase/migrations/` (`02` §10):
     - `0001_enums_and_helpers.sql` (`ingredient_unit`, `plan_timeframe`, `tag_color`, `set_updated_at()`)
     - `0002_profiles_and_auth_trigger.sql` (`profiles`, initial `handle_new_user()`, `on_auth_user_created` trigger)
     - `0003_tags.sql` (`tags`, partial unique indexes, `tags_block_system_name_collision`, system tag seed with fixed UUIDs `02` §8, RLS including `TO anon` system-tag select)
     - `0004_dishes.sql` (`dishes`, `dish_ingredients`, `dish_tags`, composite FKs, RLS, `save_dish` RPC)
     - `0005_templates.sql` (`meal_templates`, `meal_template_slots` with `ON DELETE RESTRICT` on `tag_id`, RLS, `save_template`, `delete_template`, redefine `handle_new_user()` to insert `"Standard day"` template)
     - `0006_plans.sql` (`meal_plans` with `GENERATED ALWAYS` `end_date`, `meal_plan_slots` with Postgres 15+ `ON DELETE SET NULL (dish_id)`, `touch_plan_on_slot_change` trigger, RLS, `create_meal_plan`, `assign_slot_dishes`)
     - `0007_storage.sql` (private bucket `dish-images`, 2 MB limit, allowed MIME types, `storage.objects` RLS)
  2. Run `pnpm db:start && pnpm db:reset` and generate `src/types/database.ts` via `pnpm db:types`.
  3. **[HUMAN]** Copy local Supabase URL and keys printed by `supabase status` into `.env.local`.
  4. Write integration tests (`tests/integration/db-rls-rpc.test.ts`) verifying RLS isolation across two test users A and B, all triggers, all 5 RPCs, limit checks, and storage RLS.
- **Verification Checklist:**
  - [ ] `pnpm db:reset` completes with zero SQL errors.
  - [ ] `pnpm db:types` generates `src/types/database.ts` cleanly with no uncommitted schema drift.
  - [ ] `GET /api/health` returns `200 { "ok": true }` against local Supabase.
  - [ ] `pnpm test:int` passes:
    - [ ] Signup creates `profiles` + default `"Standard day"` template (4 ordered slots).
    - [ ] User B cannot SELECT/INSERT/UPDATE/DELETE any of User A's rows or attach A's tag/dish/template (`AC-ISO-01`, `AC-ISO-02`).
    - [ ] User B cannot read/write User A's `{userA}/...` storage objects (`AC-ISO-03`).
    - [ ] System tags cannot be modified or deleted via SQL/RLS; custom tag collision with system tag fails with `TAG_NAME_TAKEN`.
    - [ ] `save_dish` enforces `pinch` quantity = 1, replaces ingredients/tags atomically, and enforces limits (500 dishes / 40 ingredients / 8 tags).
    - [ ] `delete_template` promotes most recently updated remaining template to default; deleting a tag used in a template fails (`RESTRICT`); deleting a dish sets `meal_plan_slots.dish_id = NULL` without deleting slots.
  - [ ] `pnpm check` passes.

---

### Phase 2 — Pure Domain Logic, Zod Schemas, and Test Vectors

- **Branch:** `phase-2-domain-logic`
- **Specs to read:** `03` §2–5, §7–8; `01` §4; `AGENTS.md` §6 rules 1–3, §7 (`NN-03`..`NN-07`)
- **Coverage:** `AC-DISH-02`..`03`, `AC-DISH-06`, `AC-SRCH-01`..`05`, `AC-ING-01`, `AC-GEN-01`..`08`, `AC-EDIT-02`, `AC-GRO-01`..`06`, `AC-GRO-09`, `AC-PERF-01`
- **Deliverables:**
  1. Write unit tests **first** in `tests/unit/` covering every test vector and property test in `03` (`§3.1`, `§3.2`, `§3.3`, `§3.4`, `§3.5`, `§4.5`, `§5.8`, `§7.5`, `§7.6`, `§8`).
  2. Implement pure domain modules in `src/lib/domain/`:
     - `normalize.ts` (`normalize`, `displayName`)
     - `youtube.ts` (`parseYouTubeUrl`)
     - `format.ts` (`formatQuantity`, `formatGroceryCopyList`)
     - `dates.ts` (`addDays`, `endDate`, `autoName`, `formatShortDate`)
     - `search.ts` (`prepareDishIndex`, `filterDishes`, `suggestIngredients`)
     - `generator.ts` (`mulberry32`, `pickIndex`, `pickDish`, `assignDishes`, `computeWarnings`, `pickReplacement`)
     - `grocery.ts` (`aggregateGrocery`)
  3. Define shared DTO types in `src/types/api.ts` (`03` §2) and shared Zod 4 validation schemas in `src/lib/validation/` (stripping unknown keys, trimming strings, empty optional strings → `null`, coercing `pinch` quantity to `1`).
- **Verification Checklist:**
  - [ ] Zero I/O imports inside `src/lib/domain/` (no Supabase, `fetch`, `Math.random`, `Date.now`, `process.env`).
  - [ ] `pnpm test` passes 100% of test vectors:
    - [ ] `normalize()` handles whitespace, case, Latin diacritics (`Jalapeño` → `jalapeno`), preserves Devanagari (`पनीर`).
    - [ ] `parseYouTubeUrl()` covers `watch?v=`, `youtu.be/`, `shorts/`, `embed/`, `live/`, and rejects non-YouTube hosts / short IDs.
    - [ ] `filterDishes()` matches all 11 vectors in `03` §4.5 and filters 500 dishes × 15 ingredients in `< 16 ms` (`AC-PERF-01`).
    - [ ] `assignDishes()` & `pickReplacement()` pass vectors G1–G3 and all 7 property tests × 200 runs (`03` §5.8), with Month 12-slot runtime `< 50 ms`.
    - [ ] `aggregateGrocery()` passes worked example A and vectors B–H (`03` §7.5–7.6) using integer thousandths arithmetic (`0.1 × 3 = 0.3`), `pinch` deduplication (`NN-06`), and separate unit rows (`NN-05`).
  - [ ] `pnpm check` passes.

---

### Phase 3 — Auth, Session Proxy, API Infrastructure, Design-System Primitives, and Shell

- **Branch:** `phase-3-auth-and-shell`
- **Specs to read:** `01` §5 (`F1`, `F2`, `F11`), §6 (`S1`–`S4`, `S16`, Global); `03` §1, §6.1; `04` §1–6, §7.1, §7.10, §8–10; `05` §3, §4.4, §6.1
- **Coverage:** `AC-AUTH-01`..`04`, `AC-ISO-04`, `AC-UI-01`..`03`, `AC-A11Y-01`..`03`
- **Deliverables:**
  1. Implement `src/lib/supabase/{client,server,admin,proxy}.ts` and `src/proxy.ts` (`05` §3).
  2. Implement `src/lib/api/` (`withAuth`, `checkOrigin`, `ok()`, `fail()`, typed domain errors mapped 1:1 to `03` §1.4 codes, `mappers.ts`, `fetcher.ts`).
  3. Implement `/api/v1/me` (`GET`, `PATCH`, `DELETE` including non-recursive Storage walk + `auth.admin.deleteUser` via `admin.ts`) and `/auth/callback/route.ts` with `sanitizeNextPath`.
  4. Implement `src/app/page.tsx` (`/` dish-count redirect), `src/app/error.tsx`, `src/app/(app)/error.tsx`, `src/app/not-found.tsx`, and TanStack Query provider in `src/app/layout.tsx`.
  5. Build all design-system primitives in `src/components/ui/` (`04` §5.0) implementing 3D press physics, reduced-motion fallbacks, WCAG AA contrast tokens, and accessibility semantics (`04` §10).
  6. Build `AppShell`, `PageHeader`, mobile bottom nav + More sheet (`< 768 px`), tablet icon rail (`768–1023 px`), desktop sidebar (`≥ 1024 px`).
  7. Build screens `S1` (`/login`), `S2` (`/signup`), `S3` (`/forgot-password`), `S4` (`/reset-password`), `S16` (`/settings`).
  8. Integration tests (`tests/integration/auth-and-me.test.ts`): unauthenticated `401`, bad `Origin` `403`, `GET`/`PATCH /me`, `DELETE /me` full cascade + storage removal (`AC-ISO-04`), open-redirect sanitization.
- **[HUMAN] Gate (if verifying Google OAuth):** Configure Google OAuth credentials in Supabase local/staging config if testing Google login; email signup + password reset are testable locally via Mailpit (`http://127.0.0.1:54324`) without external keys.
- **Verification Checklist:**
  - [ ] `pnpm check` passes.
  - [ ] `pnpm test:int` passes for `/api/v1/me`, `401`, `403 BAD_ORIGIN`, and `DELETE /me`.
  - [ ] Unauthenticated visit to `/dishes` or `/plans` redirects to `/login?next=…`; authenticated visit to `/login` redirects to `/`.
  - [ ] Signup → confirm via Mailpit → `/auth/callback` → lands on `/dishes`.
  - [ ] Forgot password → Mailpit reset link → `/reset-password` → updates password; visiting `/reset-password` directly without recovery session redirects to `/forgot-password`.
  - [ ] Visual & responsive inspection at `360 px`, `768 px`, and `1280 px`: 3D buttons press smoothly without shifting layout, focus ring visible on Tab, zero horizontal page scroll.
  - [ ] `admin.ts` is imported nowhere except `DELETE /api/v1/me` service (`grep` check).

---

### Phase 4 — Tags and Meal Templates (API + UI)

- **Branch:** `phase-4-tags-templates`
- **Specs to read:** `01` §5 (`F6`, `F7`), §6 (`S13`–`S15`); `03` §6.2, §6.4; `04` §7.9–7.10, §9
- **Coverage:** `AC-TAG-01`..`05`, `AC-TPL-01`..`04`
- **Deliverables:**
  1. Services and Route Handlers:
     - `/api/v1/tags` (`GET`, `POST`) and `/api/v1/tags/:id` (`PATCH`, `DELETE`)
     - `/api/v1/templates` (`GET`, `POST`) and `/api/v1/templates/:id` (`GET`, `PUT`, `DELETE`)
  2. TanStack Query hooks (`useTags.ts`, `useTemplates.ts`).
  3. Screens:
     - `S15` (`/tags`): Built-in locked section + Your tags section, New/Edit Tag dialog (1–24 chars, 8-hue `ColorSwatchPicker`), Delete confirmation & `TAG_IN_USE_BY_TEMPLATE` error dialog listing template links.
     - `S13` (`/templates`): Template cards with Default badge, slot chips, overflow actions (Edit, Make default, Delete), empty state.
     - `S14` (`/templates/new`, `/templates/[id]`): Ordered slot builder (chip tap to append up to 12, ↑/↓ buttons — no drag-and-drop per `AGENTS.md` §8, remove), grouped meal summary line, default switch.
  4. Integration tests (`tests/integration/tags-templates.test.ts`): system tag `403`, duplicate name `409`, 30 custom tags `422 LIMIT_REACHED`, tag in use `409 TAG_IN_USE_BY_TEMPLATE`, template limit `10`, default switching & delete failover, cross-user `404`.
- **Verification Checklist:**
  - [ ] `pnpm check` passes.
  - [ ] `pnpm test:int` passes all tag & template isolation, constraint, and error-code cases.
  - [ ] Built-in tags render with lock icons and no edit/delete buttons (`AC-TAG-01`).
  - [ ] Creating, renaming, recoloring, and deleting custom tags works; deleting a tag referenced by a template shows template names (`AC-TAG-04`).
  - [ ] Deleting the default template automatically marks the most recently updated remaining template as default (`AC-TPL-03`).
  - [ ] Verified at `360 px`, `768 px`, `1280 px` with loading skeletons, empty state, and error retry state.

---

### Phase 5 — Recipe Dictionary, Dish CRUD, Autocomplete, and Photo Upload

- **Branch:** `phase-5-recipe-dictionary`
- **Specs to read:** `01` §5 (`F3`–`F5`), §6 (`S5`–`S7`); `02` §6, §9; `03` §6.3; `04` §5.3–5.5, §5.9–5.10, §7.2–7.4; `05` §4
- **Coverage:** `AC-DISH-01`..`07`, `AC-IMG-01`..`04`, `AC-SRCH-01`..`07`, `AC-ING-01`, `AC-PERF-03`
- **Deliverables:**
  1. Services and Route Handlers:
     - `/api/v1/dishes` (`GET` using `filterDishes()` + batch `createSignedUrls`, `POST` using `save_dish` RPC)
     - `/api/v1/dishes/:id` (`GET` including `usage.plannedSlotCount`, `PUT`, `DELETE` including storage cleanup)
     - `/api/v1/dishes/:id/image` (`PUT` with 2 MB cap + magic-byte sniffing + old-object cleanup, `DELETE`)
     - `/api/v1/ingredients` (`GET` autocomplete source grouped by `name_normalized`)
  2. Browser image processor (`src/lib/image/process-dish-image.ts` per `05` §4).
  3. TanStack Query hooks (`useDishes.ts` with `staleTime: 30 min`, `useIngredients.ts`).
  4. Screens:
     - `S5` (`/dishes`): Instant client `filterDishes()` over cached index, search input (`/` shortcut on desktop, clear button), tag `FilterChip` bar + Any/All toggle (≥ 2 tags), sort (`A–Z`, `Newest`, disabled `Best match` when searching), URL sync (`?q=&tags=&match=&sort=`), `"Has {ingredient}"` match hint, mobile FAB.
     - `S6` (`/dishes/[id]`): `DishImage` (or deterministic placeholder), view-only `PeopleToggle` servings preview (`1 2 3 4+` + stepper `4–20`, `pinch` unscaled), plain-text instructions, `YouTubeFacade`, Delete dialog reporting `plannedSlotCount`.
     - `S7` (`/dishes/new`, `/dishes/[id]/edit`): Photo picker (replace/remove), tag multi-select + inline `+ New tag` modal, `IngredientRow` (`Combobox` autocomplete, unit `SegmentedControl` hiding quantity for `pinch`, duplicate warning, Enter-adds-row), YouTube blur validation + thumbnail preview, unsaved changes prompt, decoupled photo upload fallback toast.
  5. Integration tests (`tests/integration/dishes-images.test.ts`): CRUD, `pinch` coercion, YouTube validation, image magic-byte `415`, oversize `413`, replace/remove cleanup, cross-user `404`, `GET /dishes` query filtering parity.
- **Verification Checklist:**
  - [ ] `pnpm check` passes.
  - [ ] `pnpm test:int` passes all dish, autocomplete, search, and image security tests.
  - [ ] Searching `"paneer"` updates cards on every keystroke with zero network calls (`Network` tab shows only initial `GET /api/v1/dishes`), matches both names and ingredients, and shows `"Has {ingredient}"` on ingredient-only matches (`AC-SRCH-01`, `AC-SRCH-06`).
  - [ ] Filter + search + sort survive page reload and browser Back/Forward (`AC-SRCH-07`).
  - [ ] Uploading a > 15 MB raw image is rejected cleanly client-side; valid JPEG/PNG/WebP uploads resize to ≤ 1200 px and ≤ 2 MB stored; missing photo renders deterministic colored `Soup` placeholder (`AC-IMG-01`, `AC-IMG-03`).
  - [ ] `DishCard` list view never triggers `GET /dishes/:id` (`AC-PERF-03`).
  - [ ] Verified at `360 px`, `768 px`, `1280 px`.

---

### Phase 6 — Meal Schedule Generator and Plan Editing

- **Branch:** `phase-6-meal-plans`
- **Specs to read:** `01` §5 (`F8`, `F9`), §6 (`S8`–`S10`); `03` §5, §6.5–6.6, §8; `04` §5.6–5.7, §7.5–7.7, §9
- **Coverage:** `AC-GEN-01`..`10`, `AC-EDIT-01`..`06`, `AC-PERF-02`
- **Deliverables:**
  1. Services and Route Handlers:
     - `/api/v1/plans` (`GET` summary list)
     - `/api/v1/plans/generate` (`POST` using `assignDishes()` + `create_meal_plan` RPC + `computeWarnings()`)
     - `/api/v1/plans/:id` (`GET`, `PATCH` name/peopleCount/startDate, `DELETE`)
     - `/api/v1/plans/:id/reshuffle` (`POST` `all|empty` via `assign_slot_dishes` RPC)
     - `/api/v1/plans/:id/slots/:slotId` (`PATCH` swap/clear, `DELETE`)
     - `/api/v1/plans/:id/slots/:slotId/reroll` (`POST` using `pickReplacement()`)
     - `/api/v1/plans/:id/days/:dayIndex/slots` (`POST` auto-filled, max 12/day)
  2. TanStack Query hooks (`usePlans.ts` with optimistic swap/remove/people updates + rollback).
  3. Screens:
     - `S8` (`/plans`): Plan cards with timeframe pills, counts, overflow menu; distinct empty states for 0 dishes vs ≥ 1 dish.
     - `S9` (`/plans/new`): Timeframe segmented control (`Day · Week · Month`), local today default date, template select with live pool-size preview & 0/1-dish warnings, `PeopleToggle`, optional name with `autoName` placeholder.
     - `S10` (`/plans/[id]`): Schedule | Groceries tabs, header overflow menu (`Rename`, `Change start date`, `Reshuffle dishes…`, `Delete plan`), live derived empty-slots banner + **Fill empty slots**, desktop day-row cards (+ Month sticky `"Days 1–7"` headers), mobile `DateStrip` + single `DayCard`, `SwapDishDialog`/bottom sheet (pre-filtered by slot tag + `"Show all dishes"` toggle), `Reroll` / `"Pick for me"`, `Add meal` tag menu, `ReshuffleDialog`.
  4. Integration tests (`tests/integration/plans.test.ts`): Day/Week/Month generation, empty dictionary `422 NO_DISHES_AVAILABLE`, deterministic seed, swap any dish, reroll `ONLY_ONE_DISH`/`EMPTY_POOL`, add slot max 12 `422 LIMIT_REACHED`, remove slot preserving position gaps, reshuffle `all` vs `empty`, dish/tag deletion preserving slots (`NN-12`), cross-user `404`, Month generation latency `< 1.5 s`.
- **Verification Checklist:**
  - [ ] `pnpm check` passes.
  - [ ] `pnpm test:int` passes all generation, editing, limit, and isolation tests.
  - [ ] Generating a Month plan with 12 slots/day completes end-to-end in `< 1.5 s` (`AC-PERF-02`).
  - [ ] Generating with an empty tag pool leaves those slots empty and shows the warning banner + **Fill empty slots** button (`AC-GEN-06`).
  - [ ] Swapping with `"Show all dishes"` accepts dishes lacking the slot's tag (`AC-EDIT-01`); deleting a used dish leaves the slot empty rather than deleting the slot (`AC-EDIT-06`).
  - [ ] Desktop (day rows) and mobile (`DateStrip` + single `DayCard`) work cleanly at `360 px`, `768 px`, `1280 px`.

---

### Phase 7 — Gross Grocery Aggregator

- **Branch:** `phase-7-groceries`
- **Specs to read:** `01` §5 (`F10`), §6 (`S11`, `S12`); `03` §6.7, §7; `04` §4.6–4.7, §5.8, §7.8, §8–9
- **Coverage:** `AC-GRO-01`..`10`
- **Deliverables:**
  1. Services and Route Handlers:
     - `/api/v1/plans/:id/grocery` (`GET` supporting optional `?people=1..20` preview)
     - `/api/v1/plans/:id/grocery/checked` (`PUT` server intersection pruning stale keys + persisting `checked_grocery_keys`)
  2. TanStack Query hook (`useGrocery.ts`): client-side instant People rescaling over `baseQuantity` (`03` §7.3) + background `PATCH /plans/:id` with rollback + 400 ms debounced `PUT .../checked`.
  3. Screens:
     - `S11` (`/plans/[id]/groceries`): Sticky `PeopleToggle` card (`1 2 3 4+` + stepper `4–20`), sorted unchecked items (`g, ml, pcs, pinch`), `pinch` rule (`Salt (pinch)` unscaled with no quantity), **Got it (n)** checked section with smooth collapse/fade, `leaf-tint` highlight flash when quantities change, **Copy list** (plain text `03` §7.4) & **Uncheck all**, `"Totals only. YouChoose doesn't track what you already have."` footer, empty state when plan has 0 filled slots.
     - `S12` (`/groceries`): Server redirect to `/plans/{mostRecentlyUpdatedPlanId}/groceries`, or S8 empty state when no plans exist.
  4. Integration tests (`tests/integration/groceries.test.ts`): multi-occurrence summation, separate rows for same name in different units (`NN-05`), `pinch` single row regardless of count/People (`NN-06`), `?people=` preview vs saved `peopleCount`, `PUT .../checked` pruning stale keys after slot edit, cross-user `404`.
- **Verification Checklist:**
  - [ ] `pnpm check` passes.
  - [ ] `pnpm test:int` passes all grocery aggregation, checkoff pruning, and isolation tests.
  - [ ] Toggling `People` `1 → 2 → 3 → 4+ (5)` updates `g`/`ml`/`pcs` quantities instantaneously on screen (`NN-03`), leaves `Salt (pinch)` unchanged (`NN-06`), persists across reload, and preserves checked items (`AC-GRO-08`).
  - [ ] **Copy list** produces exact `03` §7.4 format for unchecked items and shows `"Everything is checked off"` toast when all items are checked.
  - [ ] Zero pantry/subtraction or unit-conversion controls exist (`NN-08`, `AC-GRO-10`).
  - [ ] Verified at `360 px`, `768 px`, `1280 px`.

---

### Phase 8 — End-to-End Smoke Suite, Accessibility, and Guardrail Audit

- **Branch:** `phase-8-qa-hardening`
- **Specs to read:** `AGENTS.md` §7–8 & §11; `01` §7–8; `04` §10
- **Coverage:** Full-stack E2E across `AC-AUTH-*`, `AC-ISO-*`, `AC-TAG-*`, `AC-DISH-*`, `AC-IMG-*`, `AC-SRCH-*`, `AC-TPL-*`, `AC-GEN-*`, `AC-EDIT-*`, `AC-GRO-*`, `AC-UI-*`, `AC-A11Y-*`, `AC-PERF-*`
- **Deliverables:**
  1. Write Playwright E2E smoke tests (`tests/e2e/`) running against the production Next build (`pnpm build && pnpm start`) + local Supabase:
     - `auth-and-onboarding.spec.ts`: Signup → starter template → `/` routes to `/dishes` empty state → sign out → login.
     - `dictionary-and-search.spec.ts`: Create custom tag → create dishes with photo, YouTube link, `pinch` + `g`/`pcs` ingredients → instant search (`"paneer"`, `"Has ..."` hint), tag Any/All filter, URL reload persistence, servings preview.
     - `plan-and-groceries.spec.ts`: Generate Week plan → verify warnings → swap dish, reroll slot, add meal, remove meal, reshuffle → open Groceries → toggle People `1 → 3 → 4+ (5)` → verify `pinch` rule & same-name dual-unit rows → check off item → reload → Copy list → `/groceries` shortcut redirect.
     - `isolation-and-delete.spec.ts`: User A creates dish/photo/plan → User B logs in → API returns `404` for A's dish/plan/image → User A deletes dish (slot empties without deletion) → User A deletes account (`DELETE`) → logged out and cannot log back in.
  2. Responsive & accessibility audit across all 16 screens (`S1`–`S16`) at `360 px`, `768 px`, `1280 px` (including `prefers-reduced-motion: reduce`).
  3. Guardrail audit against `AGENTS.md` §8 ("Do Not Build").
- **Verification Checklist:**
  - [ ] `pnpm check` passes.
  - [ ] `pnpm test:int` passes.
  - [ ] `pnpm test:e2e` passes all specs cleanly in Chromium (desktop & mobile 360 px viewport).
  - [ ] Every item in `04` §10 Accessibility checklist verified pass (keyboard-only traversal, Esc & focus return on dialogs/sheets, `aria-live` form errors, contrast ≥ 4.5:1 / ≥ 3:1, ≥ 44×44 px touch targets, `prefers-reduced-motion`).
  - [ ] Zero horizontal page scroll on all screens at `360 px`, `768 px`, `1280 px`.
  - [ ] Zero banned v1 features exist (no XP/streaks/progression, no pantry subtraction, no macros/calories/cost, no AI draft endpoint/UI, no cook mode, no dark mode).

---

### Phase 9 — Production Provisioning, Deployment, and Launch Verification

- **Branch:** `phase-9-deploy`
- **Specs to read:** `05` §5–8
- **Deliverables:** Follow the exact runbook in `05` §8:
  1. **[HUMAN]** Provision production Supabase project and configure Auth (Site URL, Redirect URLs, Email confirmation, Google OAuth credentials).
  2. **[HUMAN / AGENT]** Link Supabase project and run `pnpm db:push` (`0001`–`0007`).
  3. **[HUMAN]** Provision Vercel project (Node 22, `pnpm`), set the 4 production env vars (`AGENTS.md` §9), and deploy.
  4. **[HUMAN / AGENT]** Configure external uptime monitor / cron hitting `GET https://<domain>/api/health` (interval ≤ 24 h) to prevent Supabase free-tier auto-pause.
  5. Execute live production smoke verification on both desktop and mobile browsers.
- **Verification Checklist:**
  - [ ] `GET https://<domain>/api/health` returns `200 { "ok": true }`.
  - [ ] Security headers (`CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security`) present on live HTTPS responses (`05` §6.2).
  - [ ] Email signup + confirmation email delivery AND Google OAuth sign-in both land cleanly on `/` → `/dishes`.
  - [ ] Dish image upload works on mobile browser (WebP/JPEG resized ≤ 1200 px, signed URL loads, placeholder works when absent).
  - [ ] Month plan (30 days) generates in `< 1.5 s` (`AC-PERF-02`) and grocery People scaling (`1/2/3/4+`) persists across reloads.
  - [ ] Test account deletion (`DELETE`) removes all user DB rows and storage objects cleanly.
  - [ ] Production uptime ping on `/api/health` is active.
