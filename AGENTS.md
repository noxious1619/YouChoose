# AGENTS.md — YouChoose

> Master context for Antigravity. Always-on. Read fully before every task. Detailed specs live in `docs/`. Do not paste the docs into context wholesale; open the one you need (see §2).

---

## 1. What we are building

**YouChoose** is a deployed, multi-user, responsive web app (laptop and phone browsers) for cooking and meal planning. Three capabilities:

1. **Recipe Dictionary** — each user keeps their own dishes (name, one photo, ingredients stored for **1 person**, instructions, tags, optional YouTube link) with instant search over dish names **and** ingredient names, plus multi-tag filtering.
2. **Meal Schedule Generator** — the user defines a **daily template** as an ordered list of tag slots (e.g. Heavy Meal, Light Meal, Light Meal, Shake). The app generates a **Day (1)**, **Week (7)** or **Month (30)** plan from matching dishes with anti-repeat rules. Every slot can be swapped, rerolled, added or removed afterwards.
3. **Gross Grocery Aggregator** — for the open plan, sums every ingredient, scaled by a **People toggle** (`1`, `2`, `3`, `4+`). `pinch` items are listed once as `Salt (pinch)`. Gross totals only.

**Visual identity:** Duolingo-inspired — bright, playful, chunky rounded cards, tactile bouncy 3D buttons. **No gamification progression of any kind.** Full spec in `docs/04-ui-ux-design-system.md`.

The display name is one constant, `APP_NAME = "YouChoose"` in `src/lib/constants.ts`. Never hard-code the name elsewhere.

---

## 2. Source-of-truth documents

| File | Owns | Open it when |
|---|---|---|
| `docs/01-product-spec.md` | Behavior, flows, screens, validation rules, copy, acceptance criteria (`AC-*`) | Building or testing any screen or feature |
| `docs/02-data-model.md` | Tables, columns, constraints, indexes, RLS, storage layout, seed data | Writing migrations or any query |
| `docs/03-core-logic-and-api.md` | API contract, error codes, algorithms (search, generator, grocery) with test vectors | Writing route handlers or anything in `src/lib/domain/` |
| `docs/04-ui-ux-design-system.md` | Tokens, components, nav, wireframes, motion, microcopy | Writing any UI |
| `docs/05-architecture-and-deployment.md` | Stack rationale, environments, security, deploy steps | Setup, config, deploy |
| `docs/06-implementation-roadmap.md` | Phase order and verification checklists | Starting and finishing every phase |
| `docs/07-stitch-design-catalog.md` | Canonical 37-screen Google Stitch visual registry (`#1–#37`), keep/archive blocklist, strip/fix overrides | Building UI in Phases 3–8 |
| `docs/decisions-log.md` | Approved v1 scope refinements & conflict resolutions (`DEC-*`) | Resolving spec gaps or checking approved refinements |

**Precedence when documents disagree:** `AGENTS.md` §7 (non-negotiables) > `docs/decisions-log.md` (approved refinements) > `docs/03` for behavior/algorithms/API > `docs/02` for schema > `docs/01` for product behavior and copy > `docs/04` for visuals (which overrides `docs/07` Stitch mockups on any conflict) > `docs/05` for architecture/security/deploy > `docs/06` for phase order and gates. If a new conflict or gap cannot be resolved this way: **stop, choose the simplest option that satisfies §7, and append a dated entry to `docs/decisions-log.md`**. Never silently invent behavior.

---

## 3. Locked tech stack

Do not substitute, add alternatives, or upgrade majors without a `docs/decisions-log.md` entry.

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js 16.x** (App Router), **React 19.2**, **TypeScript** `strict: true` | Use the latest 16.x patch at scaffold time (≥ the Aug 2026 security release). `params`/`searchParams` are Promises (`await` them). Session refresh lives in `src/proxy.ts` (Next 16 name for middleware). Do **not** enable Cache Components in v1; all route handlers are dynamic. |
| Styling | **Tailwind CSS v4** (CSS-first `@theme` tokens) | Tokens in `src/app/globals.css`. No CSS-in-JS. |
| UI primitives | **Radix UI** (headless Dialog, Popover, DropdownMenu, Tabs, Checkbox), **sonner** (toasts), **lucide-react** (icons) | Styled by us; no component library with its own look (no MUI/Chakra/shadcn themes). |
| Font | **Nunito** via `next/font/google` | Weights 600, 700, 800, 900. |
| Forms & validation | **React Hook Form** + **Zod 4** (`@hookform/resolvers`) | The same Zod schemas validate client forms and API bodies (`src/lib/validation/`). |
| Client data | **TanStack Query v5** | Server state only. |
| Backend | **Next.js Route Handlers** under `src/app/api/v1/` | Business logic in `src/lib/domain/` (pure) and `src/lib/services/` (I/O). |
| Database | **Supabase Postgres**, SQL migrations in `supabase/migrations/` | Generated types via `supabase gen types`. No ORM. |
| Auth | **Supabase Auth** (email + password, Google OAuth) with `@supabase/ssr` cookie sessions | |
| File storage | **Supabase Storage**, one private bucket `dish-images` | One photo per dish. |
| Hosting | **Vercel** (app) + **Supabase** (data/auth/files) | See `docs/05`. |
| Package manager | **pnpm** | Commit `pnpm-lock.yaml`. |
| Tests | **Vitest** (unit + integration), **Playwright** (e2e smoke) | |
| Lint/format | **ESLint** (flat config, `eslint-config-next`) + **Prettier** | |
| Node | **Node 22 LTS** (`.nvmrc`, `engines`) | |

---

## 4. Commands (define these exact scripts in `package.json`)

| Script | Does |
|---|---|
| `pnpm dev` | Next dev server |
| `pnpm build` / `pnpm start` | Production build / serve |
| `pnpm lint` | ESLint, zero warnings allowed |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest unit tests (`tests/unit`) |
| `pnpm test:int` | Vitest integration tests against local Supabase (`tests/integration`) |
| `pnpm test:e2e` | Playwright smoke tests (`tests/e2e`) |
| `pnpm db:start` / `db:stop` | `supabase start` / `supabase stop` |
| `pnpm db:reset` | `supabase db reset` (applies all migrations + seed) |
| `pnpm db:types` | Regenerate `src/types/database.ts` |
| `pnpm db:push` | `supabase db push` (linked remote; humans run this) |
| `pnpm check` | `lint && typecheck && test` — run before every commit |

---

## 5. Repository layout

```
/
├─ AGENTS.md
├─ docs/                          # this suite (+ decisions-log.md when needed)
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/                 # NNNN_name.sql, forward-only
│  └─ seed.sql                    # empty or dev-only data; system tags live in a migration
├─ public/
├─ src/
│  ├─ proxy.ts                    # Supabase session refresh + route protection
│  ├─ app/
│  │  ├─ globals.css              # Tailwind v4 + design tokens
│  │  ├─ layout.tsx               # font, providers
│  │  ├─ page.tsx                 # redirect logic for "/"
│  │  ├─ (auth)/                  # login, signup, forgot-password, reset-password
│  │  ├─ auth/callback/route.ts   # OAuth / email-link code exchange
│  │  ├─ (app)/                   # authenticated shell
│  │  │  ├─ layout.tsx            # AppShell (sidebar / bottom nav)
│  │  │  ├─ dishes/ …             # list, new, [id], [id]/edit
│  │  │  ├─ plans/ …              # list, new, [id], [id]/groceries
│  │  │  ├─ groceries/page.tsx    # redirect to latest plan's groceries
│  │  │  ├─ templates/ …
│  │  │  ├─ tags/
│  │  │  └─ settings/
│  │  └─ api/
│  │     ├─ health/route.ts
│  │     └─ v1/ …                 # see docs/03
│  ├─ components/
│  │  ├─ ui/                      # design-system primitives (docs/04)
│  │  └─ features/                # dishes/, plans/, groceries/, templates/, tags/, shell/
│  ├─ lib/
│  │  ├─ constants.ts             # APP_NAME, LIMITS, UNIT_ORDER, TAG_COLORS
│  │  ├─ domain/                  # PURE functions, no I/O: normalize, search, generator, grocery, youtube, format, dates
│  │  ├─ validation/              # Zod schemas (shared client/server)
│  │  ├─ services/                # server-side data access (uses user-session Supabase client)
│  │  ├─ api/                     # route helpers: withAuth, ok(), fail(), origin check, mappers, client fetchers
│  │  └─ supabase/                # client.ts, server.ts, admin.ts (server-only), proxy.ts helper
│  ├─ hooks/                      # TanStack Query hooks per resource
│  └─ types/                      # database.ts (generated), api.ts (DTOs)
└─ tests/
   ├─ unit/                       # domain functions + test vectors from docs/03
   ├─ integration/                # RLS isolation, RPCs
   └─ e2e/
```

---

## 6. Coding conventions

1. **TypeScript strict, no `any`.** Use `unknown` + Zod parsing at every boundary (request bodies, query strings, env, API responses on the client).
2. **Domain logic is pure.** Everything in `src/lib/domain/` takes plain data and returns plain data: no Supabase, no `fetch`, no `Date.now()` / `Math.random()` (inject `now` and an `rng`). Each function has unit tests using the test vectors in `docs/03`.
3. **One implementation, two callers.** Search runs the same `filterDishes()` on server (`GET /dishes?q=`) and client (instant filtering). Name normalization uses only `normalize()`.
4. **API shape:** success `{ "data": … }`, failure `{ "error": { "code", "message", "details?" } }`. JSON keys are `camelCase`; DB columns `snake_case`; map in `src/lib/api/mappers.ts`. Never return raw DB rows.
5. **Every route handler** is wrapped in `withAuth` (verifies `supabase.auth.getUser()` — never trust `getSession()` on the server), parses input with Zod, calls a service, and returns via `ok()`/`fail()`. Mutations also run the `Origin` check (`docs/03` §1.5).
6. **Supabase clients:** browser (`client.ts`) for Auth calls only; server (`server.ts`) per request with the user's cookies for **all** data access so RLS applies; `admin.ts` (`import "server-only"`) is used **only** by `DELETE /api/v1/me`.
7. **Atomic writes** go through the Postgres RPCs named in `docs/02` (`save_dish`, `save_template`, `create_meal_plan`, `assign_slot_dishes`, `delete_template`). Never emulate a transaction with several client calls.
8. **Components:** server components by default; `"use client"` only where state/effects are needed. One component per file, `PascalCase.tsx`; hooks `useThing.ts`; utilities `kebab-case.ts`. Import with the `@/` alias. No default exports except Next.js route files.
9. **Styling:** only design tokens from `docs/04` (Tailwind theme variables). No raw hex values in components. No inline `style` except for dynamic values (e.g. progress width).
10. **State:** server state in TanStack Query; URL state for search/filter/tab (`?q=&tags=`); component state otherwise. **No `localStorage`/`sessionStorage` for domain data.**
11. **Errors & states:** every data screen implements loading (skeleton), empty, error (with retry), and success. Never show raw error text; use microcopy from `docs/04`.
12. **Accessibility:** semantic HTML, labelled controls, visible focus ring, ≥ 44×44 px touch targets, WCAG AA contrast, `prefers-reduced-motion` respected.
13. **Dates** are plain `YYYY-MM-DD` strings end to end. No timezone math. Timestamps are ISO-8601 UTC.
14. **Commits:** Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`). One roadmap phase = one branch = one PR; do not mix phases.
15. **Comments:** explain *why*, not *what*. Reference spec IDs (`AC-GRO-04`, `NN-04`) where a rule is non-obvious.

---

## 7. Non-negotiable constraints

Violating any of these is a bug, regardless of what else works.

| ID | Rule |
|---|---|
| NN-01 | **Strict per-user isolation.** Every user-owned table has `user_id` and RLS enabled with policies in `docs/02`. Another user's rows are invisible and unwritable. Accessing someone else's resource returns **404**, never 403. |
| NN-02 | **Service-role/secret key is used only in `src/lib/supabase/admin.ts`** for account deletion. Never in client code, never prefixed `NEXT_PUBLIC_`. |
| NN-03 | **Recipes are stored for exactly 1 person.** Quantities are multiplied by the People count only at read/display time (grocery, servings preview). Stored data is never scaled. |
| NN-04 | **Unit enum is exactly `g`, `ml`, `pcs`, `pinch`.** Enforced by DB enum + Zod. No other units, no conversions between units, ever. |
| NN-05 | **Same ingredient in two units = two separate grocery lines** (e.g. `Tomato — 450 g` and `Tomato — 6 pcs`). Never convert or merge. |
| NN-06 | **`pinch` rule:** an ingredient with unit `pinch` appears **once** on the grocery list as `<Name> (pinch)`, with no number, regardless of how many meals use it or the People count. |
| NN-07 | **Ingredient identity** = `(normalize(name), unit)`. `normalize()` (spec in `docs/03` §3.1) is the only normalizer, used for matching, aggregation, autocomplete and DB `name_normalized` columns. |
| NN-08 | **Gross totals only.** No pantry, no "already have", no subtraction. (Checking items off is a shopping aid and never changes quantities.) |
| NN-09 | **One photo per dish.** Private bucket, per-user path prefix, signed URLs, size/format limits per `docs/02` §6. Missing photo shows the placeholder. |
| NN-10 | **No gamification progression:** no XP, streaks, levels, leaderboards, badges, daily quests, progress rings, "you did it" celebration screens. Gamified *feel* is visual polish only. |
| NN-11 | **Responsive first.** Every screen is verified at 360 px, 768 px and 1280 px widths. Mobile-first CSS. No horizontal page scroll. |
| NN-12 | **Plans are self-contained.** Deleting a dish or custom tag never deletes plan slots; slots degrade gracefully (empty slot / tag-name snapshot). |
| NN-13 | **Secrets** live in env vars only; never committed, never logged. `.env.local` is git-ignored; `.env.example` is committed. |
| NN-14 | **Docs are the spec.** Do not add features, fields, screens or endpoints that the docs do not define. |

---

## 8. Do Not Build (v1 guardrails)

Do not build, stub, scaffold, or leave "TODO" UI for any of these:

- AI recipe generation or any LLM call (deferred to v2; see extension point in `docs/01` §9)
- Cook mode, step-by-step walkthroughs, timers
- Macros, calories, nutrition, cost/price tracking
- Leftovers, batch-cooking, or cross-meal carryover logic
- Pantry inventory or "already have" subtraction
- XP, streaks, levels, badges, leaderboards, daily quests, progress bars that measure user achievement
- Unit conversion (g↔kg, ml↔l, pcs↔g) or display conversion
- Multiple photos per dish, photo galleries, video upload
- Social features: public/shared recipes, followers, comments, ratings, plan sharing
- Recipe import from URL, bulk import/export, data export (exception: client-side single-plan `.txt` download per `DEC-001` in `docs/decisions-log.md`)
- Grocery sub-range selection, store/aisle grouping, grocery sharing links
- Notifications, push, email digests (other than Supabase auth emails)
- Dark mode, i18n/localization (English UI only), offline mode/service worker, native apps
- Drag-and-drop reordering (use up/down buttons where ordering is editable)
- Admin panel, payments, teams/households

---

## 9. Environment variables

Defined in `.env.example` (committed, no real values) and validated at boot by `src/lib/env.ts` (Zod; fail fast).

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | public | Canonical origin (e.g. `http://localhost:3000`, `https://app.example.com`); used for auth redirects and the `Origin` check |
| `NEXT_PUBLIC_SUPABASE_URL` | public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public | Supabase publishable key (legacy `anon` key also works if that is all the dashboard shows) |
| `SUPABASE_SECRET_KEY` | **server only** | Secret key (legacy `service_role`) — only for `DELETE /api/v1/me` |

---

## 10. Working agreement for the agent

1. Start every task by naming the phase (from `docs/06`) and the acceptance IDs you are implementing.
2. Read the relevant doc sections (including `docs/07-stitch-design-catalog.md` for UI phases and `docs/decisions-log.md` for approved refinements) before writing code. Quote spec IDs in PR descriptions.
3. Write the unit tests for domain functions **before** the implementation (use the test vectors in `docs/03`).
4. After finishing a phase: run `pnpm check`, run the phase's verification checklist in `docs/06` item by item, and report each item as pass/fail with evidence. Do not start the next phase until all items pass.
5. Steps marked **HUMAN** in `docs/06` need credentials or dashboard access. Stop and list exactly what the human must do; do not fake or skip them.
6. If you discover a spec error, fix the doc in the same PR and log it in `docs/decisions-log.md`.

---

## 11. Definition of done (every PR)

- [ ] `pnpm check` passes (lint zero warnings, typecheck, unit tests)
- [ ] New/changed domain logic has unit tests; new RLS-relevant tables have integration tests
- [ ] Screen works at 360 / 768 / 1280 px with loading, empty, error states
- [ ] Keyboard-operable; focus ring visible; no contrast failures
- [ ] No `console.log`, no unused code, no new dependencies outside §3
- [ ] Acceptance criteria IDs covered are listed in the PR description
- [ ] Docs updated if behavior changed
