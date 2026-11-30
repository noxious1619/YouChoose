# 05 — Architecture and Deployment

Status: v1 · Owner: architecture · Companion docs: `AGENTS.md`, `01` product, `02` data, `03` logic/API, `04` UI.
This document defines the production runtime architecture, stack rationale, authentication/proxy flow, image storage pipeline, environment configuration, security hardening (`§6`), observability, and step-by-step deployment runbook.

---

## 1. System architecture overview

YouChoose runs as a **single Next.js 16 full-stack application** deployed to **Vercel**, backed by **Supabase** (managed Postgres, Auth, and private Storage). No separate backend server, job queue, or ORM is required in v1.

```mermaid
flowchart LR
  subgraph Browser["Client Browser (Laptop & Mobile)"]
    UI["React 19 UI + TanStack Query v5"]
    ImgProc["Canvas Image Processor\n(≤1200 px WebP/JPEG)"]
  end

  subgraph Vercel["Vercel (Next.js 16 App Router)"]
    Proxy["src/proxy.ts\n(Cookie refresh & page guard)"]
    Pages["Server Components\n((auth), (app), /)"]
    API["Route Handlers\n(/api/v1/*, /api/health)"]
    Services["Services & Mappers\n(src/lib/services/)"]
    Domain["Pure Domain Logic\n(src/lib/domain/)"]
  end

  subgraph Supabase["Supabase Platform"]
    Auth["Supabase Auth\n(Email + Google OAuth)"]
    DB["Postgres 15+\n(RLS + Atomic RPCs)"]
    Storage["Private Bucket\n(dish-images)"]
  end

  YT["YouTube Nocookie / i.ytimg.com\n(Embed & thumbnail only)"]

  UI -->|"Auth SDK (PKCE)"| Auth
  UI -->|"Page nav"| Proxy --> Pages
  UI -->|"/api/v1/* JSON"| API
  ImgProc -->|"PUT /dishes/:id/image"| API
  API --> Services
  Services --> Domain
  UI -->|"Instant filter & scaling"| Domain
  Pages -->|"Server client (cookies)"| DB
  Services -->|"User-session client (RLS)"| DB
  Services -->|"Sign URLs / upload / delete"| Storage
  Services -->|"admin.ts (DELETE /me only)"| Auth
  Services -->|"admin.ts (DELETE /me only)"| Storage
  UI -->|"Signed URL <img> (1 h TTL)"| Storage
  UI -.->|"YouTubeFacade"| YT
```

### 1.1 Key request flows

| Flow | Path | Key architectural rule |
|---|---|---|
| **SSR page visit** | Browser → `src/proxy.ts` → Server Component | `proxy.ts` refreshes cookies via `getUser()`. Unauthenticated requests to `(app)` routes redirect `307` to `/login?next=…`. |
| **JSON API mutation** | Browser → `/api/v1/*` → `Origin` check → `withAuth` → Zod → Service → Postgres RLS/RPC → Mapper | Never uses `admin.ts`. Every query runs through the user-session Supabase client (`server.ts`). |
| **Dictionary search & scaling** | Initial `GET /api/v1/dishes` / `GET /api/v1/plans/:id/grocery` → TanStack Query cache → `src/lib/domain/` | Same pure `filterDishes()` and `aggregateGrocery()` execute in browser (instant UI) and server (canonical API). |
| **Dish photo upload** | Browser resizes/strips EXIF → `PUT /api/v1/dishes/:id/image` → magic-byte sniff → Storage → `dishes.image_path` → signed URL | Client never uploads directly to Storage; server enforces ownership, magic bytes, and 2 MB cap. |
| **Account deletion** | `DELETE /api/v1/me` (`{ confirm: "DELETE" }`) → `admin.ts` storage prefix purge → `auth.admin.deleteUser()` → client sign-out | Postgres `ON DELETE CASCADE` removes all user tables after storage objects are purged. |

---

## 2. Stack rationale and module boundaries

### 2.1 Why this stack (and what was rejected)

| Decision | Chosen | Rationale | Rejected alternative |
|---|---|---|---|
| **Monorepo vs. Single App** | Single Next.js 16 App Router app | Shared TypeScript types, shared Zod schemas (`src/lib/validation/`), and shared pure domain functions (`src/lib/domain/`) between UI and `/api/v1/*` with one deploy artifact. | Separate Express/Fastify API + React SPA (doubles CORS, deploy, and type-sync friction). |
| **Database access** | `@supabase/ssr` + SQL migrations + `supabase gen types` | Native Postgres RLS, partial unique indexes, `GENERATED ALWAYS` columns (`end_date`), Postgres 15+ column-list `ON DELETE SET NULL (dish_id)`, and transactional RPCs without ORM abstraction leakage. | Prisma / Drizzle (adds migration drift alongside Supabase RLS/triggers and weakens RLS testing). |
| **Caching strategy** | Dynamic route handlers + TanStack Query v5 client cache | Private per-user data must never leak across users via static/ISR caches. Cache Components remain **disabled** in v1; TanStack Query caches the ≤ 500-dish index locally (`staleTime: 30 min`). | Next.js Cache Components / aggressive `unstable_cache` (unnecessary complexity and tenant-leak risk). |
| **Auth** | Supabase Auth (Email + Google OAuth) | Built-in PKCE OAuth, email confirmation, password recovery, and `auth.uid()` integration inside Postgres RLS. | Custom JWT/Lucia or Auth.js alongside Supabase (forces manual JWT minting for RLS). |
| **Photo storage** | Private Supabase Storage bucket (`dish-images`) + signed URLs | Enforces per-user isolation (`AC-ISO-03`) without running a custom S3 presigner. Browser pre-resizes to ≤ 1200 px WebP/JPEG so free-tier Image Transformations are unnecessary. | Public S3/R2 bucket (violates strict per-user photo privacy) or Next `<Image>` proxy (burns Vercel optimization quota on rotating signed URLs). |
| **Styling & UI** | Tailwind CSS v4 (`@theme`) + headless Radix UI + `sonner` + `lucide-react` | Zero runtime CSS-in-JS cost, full ownership of chunky 3D Duolingo-inspired press states (`04`), WCAG-accessible dialogs/menus/tabs out of the box. | MUI / Chakra / pre-themed UI kits (fights the custom 3D depth aesthetic). |

### 2.2 Strict dependency direction

Code inside `src/` follows strict one-way imports:

```text
src/app/**  ──▶  src/components/**, src/hooks/**
                 │
                 ▼
            src/lib/api/fetcher.ts  ──(HTTP JSON)──▶  src/app/api/v1/**
                                                      │
                                                      ▼
                                               src/lib/services/**
                                                      │
                       ┌──────────────────────────────┼──────────────────────────────┐
                       ▼                              ▼                              ▼
             src/lib/domain/**             src/lib/validation/**           src/lib/supabase/server.ts
             (ZERO I/O / pure)             (shared client/server)         (per-request RLS client)
```

Boundary rules enforced by code review and lint:
1. `src/lib/domain/**` may import **only** `src/lib/constants.ts` and `src/types/**`. Never import React, Next, Supabase, `fetch`, `Date.now()`, or `Math.random()`.
2. `src/components/**` and `src/hooks/**` never import `src/lib/supabase/server.ts`, `src/lib/supabase/admin.ts`, or `src/lib/services/**`. Client components import `src/lib/supabase/client.ts` **only** for Auth actions (`signInWithPassword`, `signInWithOAuth`, `signUp`, `resetPasswordForEmail`, `updateUser`, `signOut`).
3. `src/lib/supabase/admin.ts` includes `import "server-only"` at line 1 and is imported **only** by the account deletion handler/service (`DELETE /api/v1/me`).

---

## 3. Authentication, session lifecycle, and `src/proxy.ts`

### 3.1 Session transport and refresh (`src/proxy.ts`)

Next.js 16 uses `src/proxy.ts` (exporting `proxy()` and `config.matcher`, replacing legacy `middleware.ts`) to keep `@supabase/ssr` auth cookies fresh before Server Components render:

1. Build a `createServerClient` using `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, wiring `cookies.getAll()` and `cookies.setAll()` to update both the forwarded request headers and the outgoing `NextResponse`.
2. Call `await supabase.auth.getUser()` — **never** `getSession()`, because `getSession()` reads unverified cookie payloads without validating the signature/session with Supabase Auth.
3. Exclude static paths from the proxy matcher: `_next/static`, `_next/image`, `favicon.ico`, and image extensions (`svg|png|jpg|jpeg|webp|ico`).

### 3.2 Route access matrix

| Path pattern | Unauthenticated behavior | Authenticated behavior |
|---|---|---|
| `/api/health` | Allow (`200` / `503`) | Allow (`200` / `503`) |
| `/api/v1/*` | Pass through to handler (`withAuth` returns `401 UNAUTHENTICATED` JSON) | Refresh cookies if needed; pass through |
| `/auth/callback` | Allow (exchanges PKCE `code` for session cookies) | Allow |
| `/login`, `/signup`, `/forgot-password` | Render auth screen | `307` redirect to `/` |
| `/reset-password` | Client/server checks active recovery session; missing session → redirect to `/forgot-password` | Render password reset form |
| `/` (`src/app/page.tsx`) | `307` redirect to `/login` | Server counts user's dishes (`head: true`): `0` → redirect `/dishes`; `≥ 1` → redirect `/plans` |
| `(app)` routes (`/dishes/*`, `/plans/*`, `/groceries`, `/templates/*`, `/tags`, `/settings`) | `307` redirect to `/login?next=<encoded path + search>` | Render page inside `AppShell` |

### 3.3 Open-redirect protection (`sanitizeNextPath`)

Whenever `/login` or `/auth/callback` reads the `?next=` query parameter:
- Accept only non-empty strings starting with a single `/` and NOT starting with `//` or `/\`.
- Reject anything containing protocol schemes (`http:`, `javascript:`) or control characters.
- Fallback on invalid input is always `/`.

### 3.4 Auth callback (`src/app/auth/callback/route.ts`)

1. Read `code` and `next` from `requestUrl.searchParams`.
2. Compute `safeNext = sanitizeNextPath(next)`.
3. If `code` exists, create the server Supabase client and run `await supabase.auth.exchangeCodeForSession(code)`.
4. Determine redirect base origin:
   - Production: `env.NEXT_PUBLIC_SITE_URL` (prevents `Host` header spoofing).
   - Preview / local dev: request origin when matching local host or `VERCEL_URL` host.
5. On success → `307` redirect to `${origin}${safeNext}`. On missing code or error → `307` redirect to `${origin}/login?error=auth_callback`.

---

## 4. Single-photo storage and processing pipeline

Matches `02` §6 and `03` §6.3 cleanly without needing paid Supabase Image Transformations:

1. **Client pre-processing (`src/lib/image/process-dish-image.ts`):**
   - Reject files `> 15 MB` immediately before decoding (`04` §9.5 error copy).
   - Decode with EXIF orientation baked in: `createImageBitmap(file, { imageOrientation: "from-image" })`.
   - Resize onto an offscreen `<canvas>` so `max(width, height) ≤ 1200` (never upscale).
   - Export as `image/webp` at quality `0.80`; if the browser returns non-WebP (older iOS/WebKit edge cases), export as `image/jpeg` at quality `0.82`.
   - If resulting blob `> 2,097,152` bytes (2 MB), re-encode once at quality `0.60`. If still `> 2 MB`, surface a validation error.
   - Canvas re-encoding strips all EXIF/GPS camera metadata automatically.
2. **Server upload (`PUT /api/v1/dishes/:id/image`):**
   - `Origin` check + `withAuth` + verify `dishId` exists for `userId` (`404 NOT_FOUND` otherwise).
   - Extract `multipart/form-data` field `file`; reject missing field (`400 VALIDATION_ERROR`) or size `> 2,097,152` (`413 PAYLOAD_TOO_LARGE`).
   - Read first 16 bytes and **sniff magic bytes** (ignore client `Content-Type` header):
     - JPEG: `FF D8 FF`
     - PNG: `89 50 4E 47 0D 0A 1A 0A`
     - WebP: `RIFF` (`52 49 46 46`) at offset 0 and `WEBP` (`57 45 42 50`) at offset 8.
     - Anything else (including SVG/GIF/HTML) → `415 UNSUPPORTED_MEDIA_TYPE`.
   - Generate path `{userId}/{dishId}/{crypto.randomUUID()}.{ext}` (`webp`, `jpg`, `png`). Fresh UUID avoids stale browser/CDN caching on replace.
   - Upload to `dish-images` via the **user-session client** (storage RLS checks `(storage.foldername(name))[1] = auth.uid()::text`).
   - Update `dishes.image_path` to the new path, then delete the old `image_path` (best-effort: failure logged, never fails the request).
   - Return `200 { data: { imageUrl } }` with a 3600 s signed URL.
3. **Batch URL signing & client refresh:**
   - `GET /dishes` and `GET /plans/:id` collect every non-null `image_path` (deduplicated) and issue one `createSignedUrls(paths, 3600)` call.
   - Client TanStack Query `staleTime` is `30 * 60 * 1000` (30 min), half the 60 min URL TTL.
   - `DishImage` renders standard `<img loading="lazy" decoding="async">` (not `next/image`, avoiding Vercel image-proxy billing and signed-URL cache issues). On `<img>` `onError`, invalidate the dish/plan query once per URL; if still failing, render the deterministic placeholder tile (`04` §5.9).
4. **Non-recursive purge on `DELETE /api/v1/me`:**
   - Supabase Storage `.list(prefix)` lists only one directory level (`{userId}/` returns `{dishId}` folder entries).
   - `account.service.ts` must iterate each `{dishId}` folder under `{userId}`, call `.list("${userId}/${folder.name}", { limit: 1000 })`, collect all file paths, and remove them in chunks of 100 via `admin.ts` **before** calling `auth.admin.deleteUser(userId)`.

---

## 5. Environments, configuration, and secrets

### 5.1 Environment matrix

| Aspect | Local Development | Preview (Vercel PRs) | Production |
|---|---|---|---|
| **App URL (`NEXT_PUBLIC_SITE_URL`)** | `http://localhost:3000` | Explicit staging URL or dynamic `https://${VERCEL_URL}` fallback | `https://<production-domain>` |
| **Supabase instance** | Local CLI Docker stack (`127.0.0.1:54321`) | Dedicated Staging Supabase project (optional; **never** prod) | Production Supabase project |
| **Auth email testing** | Local Mailpit (`http://127.0.0.1:54324`) | Staging Supabase SMTP / confirmation off or test inbox | Production Supabase Auth (custom SMTP recommended at scale) |
| **Google OAuth** | Optional local test credentials or disabled in favor of email/password | Staging OAuth callback URL | Production Google OAuth Client ID/Secret |
| **Secrets location** | `.env.local` (git-ignored) | Vercel Preview Env Vars (staging keys only) | Vercel Production Env Vars |

### 5.2 Environment variable contract (`.env.example` & `src/lib/env.ts`)

`.env.example` (committed with placeholder values only):

| Variable | Required | Client-exposed? | Validation rule (`src/lib/env.ts`) |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Yes | Yes | Valid `http://` or `https://` URL, no trailing slash |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Yes | Valid `http://` or `https://` URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Yes | Non-empty string |
| `SUPABASE_SECRET_KEY` | Server only | **No** | Non-empty string (validated lazily on server import of `admin.ts`, or via server-only schema so client bundles never reference `process.env.SUPABASE_SECRET_KEY`) |

> **Client/server split rule in `src/lib/env.ts`:** Expose `publicEnv` (reads `process.env.NEXT_PUBLIC_*` explicitly by static property access for Next.js client bundling) separately from `getServerEnv()` (which reads `SUPABASE_SECRET_KEY`). Never export `SUPABASE_SECRET_KEY` from any module reachable by `"use client"` components.

---

## 6. Security hardening and HTTP headers

*(Referenced by `01` §8 as `05 §6`.)*

### 6.1 Application security controls

| Control | Implementation | Verification |
|---|---|---|
| **Database RLS + Composite FKs** | Every user table enforces `user_id = (select auth.uid())` plus composite FKs `(x_id, user_id)` (`02` §4). | Phase 1 RLS integration tests (`AC-ISO-01`, `AC-ISO-02`). |
| **404 on cross-user access (`NN-01`)** | Missing rows and foreign-owned rows both return `404 NOT_FOUND` — never `403` (prevents resource existence probing). | Integration tests across every `:id` endpoint. |
| **Cookie CSRF defense (`Origin` check)** | All `POST`, `PUT`, `PATCH`, `DELETE` calls to `/api/v1/*` verify the `Origin` header host matches `NEXT_PUBLIC_SITE_URL` host (or local `Host` in dev). Mismatch or missing header → `403 BAD_ORIGIN`. Skipped only when `NODE_ENV === "test"`. | Unit/integration test for `checkOrigin()`. |
| **Auth verification (`getUser`)** | `withAuth` and `proxy.ts` always verify via `supabase.auth.getUser()`, never trusting raw session cookie claims. | Auth guard tests (`AC-AUTH-04`). |
| **Input & output hygiene** | Zod `.parse()` strips unknown keys at every API boundary; `mappers.ts` projects explicit DTO fields so internal DB columns (`user_id`, `name_normalized`, `image_path`, `seed` where unneeded) or raw SQL errors never leak. | Unit + integration validation tests. |
| **Upload safety** | Magic-byte sniffing (`JPEG`, `PNG`, `WebP` only), SVG blocked, 2 MB cap, non-predictable UUID filenames, private bucket + 1 h signed URLs. | Image upload integration tests (`AC-IMG-02`, `AC-ISO-03`). |
| **YouTube embed isolation** | Only `youtube.com` / `youtu.be` 11-char IDs stored (`03` §3.2); embedded only via `https://www.youtube-nocookie.com/embed/{id}` with `referrerPolicy="strict-origin-when-cross-origin"`. | `parseYouTubeUrl` tests (`AC-DISH-06`). |
| **HTML/XSS safety** | Plain text only in dish instructions (`React` text rendering; no `dangerouslySetInnerHTML`, no Markdown-to-HTML parser in v1). | Code review + E2E XSS payload test. |

### 6.2 HTTP security headers (`next.config.ts`)

Configure `async headers()` in `next.config.ts` on `source: "/(.*)"`:

| Header | Value | Notes |
|---|---|---|
| `Content-Security-Policy` | See directive table below | Built dynamically in `next.config.ts` to allow `SUPABASE_URL` origin (+ `127.0.0.1:54321` / `localhost:54321` in `development`). |
| `X-Content-Type-Options` | `nosniff` | Prevents MIME sniffing. |
| `X-Frame-Options` | `DENY` | Clickjacking defense (matches `frame-ancestors 'none'`). |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Required by YouTube embeds while limiting cross-origin leakage. |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | `<input type="file">` photo/camera capture does not require WebRTC `camera` permission. |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Apply when `NODE_ENV === "production"` only (never on `localhost`). |

#### Content Security Policy directives

| Directive | Production value | Development addition |
|---|---|---|
| `default-src` | `'self'` | — |
| `script-src` | `'self' 'unsafe-inline'` | `'unsafe-eval'` (React fast refresh / source maps) |
| `style-src` | `'self' 'unsafe-inline'` | — |
| `img-src` | `'self' data: blob: <SUPABASE_ORIGIN> https://i.ytimg.com` | `http://127.0.0.1:54321 http://localhost:54321` |
| `font-src` | `'self'` | — |
| `connect-src` | `'self' <SUPABASE_ORIGIN>` | `http://127.0.0.1:54321 ws://127.0.0.1:54321 http://localhost:54321 ws://localhost:54321` |
| `frame-src` | `https://www.youtube-nocookie.com` | — |
| `frame-ancestors` | `'none'` | — |
| `base-uri` | `'self'` | — |
| `form-action` | `'self'` | — |
| `object-src` | `'none'` | — |
| `upgrade-insecure-requests` | Included in production | **Omitted** in development (breaks `http://localhost`) |

`<SUPABASE_ORIGIN>` is derived at config load from `new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin` (with safe fallback if unset during lint/typecheck).

---

## 7. Observability, error boundaries, and health keep-alive

### 7.1 Structured server logging (zero PII)

Route handlers and services log unexpected errors (`500 INTERNAL`) and best-effort storage cleanup warnings as single-line JSON to `stderr`/`stdout` (captured automatically by Vercel Logs):

```json
{ "level": "error", "code": "INTERNAL", "route": "POST /api/v1/plans/generate", "requestId": "uuid", "userIdPrefix": "a1b2c3d4", "durationMs": 42, "message": "rpc_failed" }
```

**Never log:** email addresses, display names, passwords, auth tokens, cookies, full `SUPABASE_SECRET_KEY`, signed image URLs, or full recipe bodies.

### 7.2 Error boundaries

- `src/app/error.tsx` and `src/app/(app)/error.tsx`: client error boundaries showing the design-system error panel ("Couldn't load this. Check your connection and try again." + **Try again** button calling `reset()`).
- `src/app/not-found.tsx`: friendly 404 screen with **Back to Dishes** primary link.

### 7.3 Health check & Supabase pause prevention

- `GET /api/health` (`03` §6.9) uses the anon Supabase client to execute a lightweight `SELECT id FROM tags WHERE user_id IS NULL LIMIT 1`.
- Returns `200 { "ok": true }` (cache-control `no-store`) when Postgres responds; `503 { "ok": false }` otherwise.
- **Free-tier keep-alive:** Supabase pauses free projects after 7 days of zero DB activity. Configure either a free external monitor (e.g., UptimeRobot hitting `https://<domain>/api/health` every 6–12 hours) or a scheduled GitHub Action / Vercel Cron hitting `/api/health` every 3 days.

---

## 8. Production deployment runbook

Steps tagged **HUMAN** require dashboard credentials or DNS access; steps tagged **AGENT** can be run via CLI once credentials exist.

1. **[HUMAN] Provision Supabase Production Project**
   - Create project in Supabase Dashboard (pick the region closest to users and co-located with Vercel's default function region, e.g., `us-east-1` or `ap-south-1`).
   - Record `Project URL`, `Publishable` (or `anon`) key, and `Secret` (or `service_role`) key.
2. **[HUMAN / AGENT] Push Database & Storage Migrations**
   - Link project: `npx supabase link --project-ref <ref>`
   - Push forward-only migrations `0001`–`0007`: `pnpm db:push`
   - Verify in Supabase Dashboard: 9 tables (`profiles`, `tags`, `dishes`, `dish_ingredients`, `dish_tags`, `meal_templates`, `meal_template_slots`, `meal_plans`, `meal_plan_slots`), 6 system tags in `tags`, RLS enabled on every table, and private bucket `dish-images` created.
3. **[HUMAN] Configure Supabase Auth**
   - Authentication → URL Configuration:
     - **Site URL:** `https://<production-domain>`
     - **Redirect URLs:** `https://<production-domain>/auth/callback` (and `http://localhost:3000/auth/callback` if testing locally against staging, or preview wildcard `https://*-<vercel-scope>.vercel.app/auth/callback` on staging only).
   - Authentication → Providers → Email: enabled, Confirm email enabled (recommended for public deployment).
   - Authentication → Providers → Google: create OAuth 2.0 Web Client in Google Cloud Console with authorized redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`; paste Client ID + Client Secret into Supabase.
4. **[HUMAN] Configure Vercel Project & Deploy**
   - Import GitHub repository in Vercel, framework preset **Next.js**, install command `pnpm install --frozen-lockfile`, build command `pnpm build`, Node.js version `22.x`.
   - Set Production Environment Variables (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`).
   - Trigger production deployment and bind custom domain (if used). Ensure `NEXT_PUBLIC_SITE_URL` matches the final canonical HTTPS origin exactly (including `www.` or apex) or `Origin` checks will reject mutations!
5. **[HUMAN / AGENT] Post-Deploy Smoke Verification**
   - `GET https://<domain>/api/health` → `200 { "ok": true }`.
   - Inspect response headers (`curl -I https://<domain>/login`) → verify CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`.
   - Sign up a test account, confirm email, verify starter `"Standard day"` template exists and `/` lands on `/dishes`.
   - Create 2+ dishes with photo + YouTube link + `pinch` ingredient, generate a Month plan, verify `< 1.5 s` latency, rescale groceries, test Google OAuth login, and delete the test account (`DELETE`) verifying storage cleanup.
6. **[HUMAN] Enable Uptime Ping & Confirm Recovery Strategy**
   - Point uptime ping at `https://<domain>/api/health` (interval ≤ 24 h) to prevent Supabase free-tier pausing.
   - **Rollback policy:** Code rollbacks happen instantly via Vercel Deployment Promote/Rollback. Schema migrations are strictly **forward-only** (`AGENTS.md` §5); fix schema defects with a new `NNNN_*.sql` migration rather than editing shipped files.

---

## 9. Capacity and free-tier headroom (v1 limits vs quotas)

The per-user limits in `01` §4 are explicitly sized to stay fast without pagination and comfortably within Vercel Hobby + Supabase Free tiers:

| Resource | v1 Ceiling (`01` §4) | Worst-case payload / storage footprint | Headroom impact |
|---|---|---|---|
| Dishes per user | 500 | `GET /dishes` index JSON (≤ 500 × ~300 B) ≈ **150 KB** | Filters in < 16 ms in browser memory (`AC-PERF-01`). |
| Dish photo | 1 per dish, ≤ 2 MB hard cap (~150–300 KB typical 1200 px WebP) | 100 photos/user ≈ **20–30 MB** | 1 GB Supabase Free storage supports ~30–50 active photo-heavy users before Pro upgrade. |
| Month plan slots | 30 days × 12 slots max = 360 slots | `GET /plans/:id` JSON ≈ **50 KB** | Generation runs `< 50 ms` in JS and `< 1.5 s` end-to-end (`AC-PERF-02`). |
| Checked grocery keys | ≤ 500 keys per plan | `text[]` array ≈ **15 KB** | Single-row update; zero scaling bottleneck. |
