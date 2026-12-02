# 01 — Product Specification (PRD)

Status: v1 · Owner: product · Companion docs: `02` data, `03` logic/API, `04` UI.
Where this document says "see 03/04", the referenced document holds the exact detail.

---

## 1. Purpose and scope

YouChoose lets a person (a) keep a personal dictionary of dishes, (b) generate a Day / Week / Month meal plan from a daily template of tag slots, and (c) instantly get a gross grocery list scaled for the number of people eating.

### 1.1 In scope (v1)

| Area | Included |
|---|---|
| Accounts | Email + password, Google sign-in, password reset, sign out, delete account |
| Dictionary | Dish CRUD, one photo, ingredients (per 1 person), instructions, tags, YouTube link, instant search (name + ingredient), multi-tag filter |
| Tags | 6 system tags (locked) + custom tags (create, rename, recolor, delete) |
| Templates | Create/edit/delete named daily templates; one default; ordered tag slots |
| Plans | Generate Day / Week / Month; swap, reroll, add slot, remove slot, reshuffle all, fill empty; rename; change start date; delete |
| Groceries | Per-plan aggregated list, People toggle, `pinch` rule, check-off, uncheck all, copy as text |

### 1.2 Out of scope (v1)

AI recipe generation (v2 extension point only, §9), cook mode/timers, macros/calories/cost, leftovers/batch cooking, pantry subtraction, XP/streaks/levels/badges/leaderboards/quests, unit conversion, multi-photo, social/sharing, import/export, dark mode, localization. Full list: `AGENTS.md` §8.

---

## 2. Personas

| Persona | Context | What they need |
|---|---|---|
| **Solo planner** | Cooks for 1. Plans on laptop Sunday, uses phone at the store. | Fast week plan, a list that is easy to tick off one-handed. |
| **Family cook** | Cooks for 3–4 (the `4+` toggle). Edits the week on a laptop, checks recipes on phone in the kitchen. | One-tap scaling, quick swaps when someone dislikes a dish, no duplicate grocery lines. |
| **Shake-and-snack regular** | Plan is mostly Shake / Juice / Snack slots plus one big meal. | Template with repeated small slots, variety without thinking, many tiny ingredient lines (including `pinch`). |

---

## 3. Glossary

| Term | Definition |
|---|---|
| **Dish** | A recipe in a user's dictionary. |
| **Ingredient line** | One row of a dish: `name`, `quantity` (for **1 person**), `unit`. |
| **Unit** | Exactly one of `g`, `ml`, `pcs`, `pinch`. |
| **Tag** | A label on dishes. **System tags** (6, locked): Heavy Meal, Light Meal, Heavy Snack, Light Snack, Shake, Juice. **Custom tags**: user-created. |
| **Template** | A named, ordered list of slots, each slot = one tag. Example: `Light Meal, Heavy Meal, Light Snack, Heavy Meal`. |
| **Slot** | One meal position on one day of a plan; has a tag and (maybe) a dish. |
| **Pool** | The set of the user's dishes carrying a slot's tag. |
| **Plan** | A generated schedule: `timeframe` (day/week/month), `startDate`, days, slots, `peopleCount`. |
| **Day index** | 0-based position of a day in a plan (0 … numDays−1); date = startDate + dayIndex. |
| **People count** | Integer 1–20 multiplying g/ml/pcs quantities; UI shows `1 2 3 4+`. |
| **Grocery item** | One aggregated line keyed by `(normalized name, unit)`. |

---

## 4. Global rules and limits

| Rule | Value |
|---|---|
| Dishes per user | 500 |
| Dish name | 1–80 chars |
| Ingredients per dish | 1–40 |
| Ingredient name | 1–60 chars |
| Quantity | 0.001 – 99,999.999, ≤ 3 decimals (forced to 1 when unit is `pinch`) |
| Instructions | ≤ 8,000 chars, plain text |
| YouTube URL | ≤ 200 chars; hosts `youtube.com`, `www.youtube.com`, `m.youtube.com`, `youtu.be` only |
| Tags per dish | ≤ 8 |
| Custom tags per user | ≤ 30; name 1–24 chars; unique case-insensitively across system + own tags |
| Templates per user | ≤ 10; name 1–40 chars, unique per user (case-insensitive); 1–12 slots |
| Plans per user | 100; plan name 1–60 chars |
| Slots per plan day | ≤ 12 |
| People count | 1–20 (default 1) |
| Photo | JPEG/PNG/WebP; processed to ≤ 1200 px longest edge; hard cap 2 MB stored |
| Timeframes | Day = 1 day, Week = 7 consecutive days, Month = 30 consecutive days, starting on `startDate` (not calendar-aligned) |

Limit breaches return `422 LIMIT_REACHED` (see 03). The UI disables the triggering control and explains the limit before the user hits it where practical.

---

## 5. User flows

### F1 — Sign up and first run
1. User opens `/signup`, enters email + password (min 8) or taps "Continue with Google".
2. If email confirmation is on: "Check your inbox" screen; the link returns via `/auth/callback` to the app.
3. First authenticated visit to `/` → server checks dish count: **0 dishes → `/dishes`** (empty state with "Add your first dish"), otherwise `/plans`.
4. A starter template "Standard day" already exists (created at signup, see 02 §7).

### F2 — Log in, log out, reset password
1. `/login`: email + password or Google. Success → `next` param or `/`.
2. Forgot password: `/forgot-password` → email link → `/auth/callback?next=/reset-password` → set new password → signed in → `/`.
3. Sign out from sidebar (desktop) or More sheet → Settings (mobile) → `/login`.

### F3 — Add a dish
1. Dishes → **Add dish** → form.
2. Optionally add/take a photo (processed in the browser).
3. Enter name; pick tags (or create a custom tag inline).
4. Add ingredient lines (name with autocomplete, quantity, unit).
5. Optional instructions and YouTube link.
6. **Save dish** → dish saved; photo uploaded; navigate to dish detail with toast "Dish saved".

### F4 — Find a dish
1. On Dishes, type in search: results filter on every keystroke, matching dish names **and** ingredient names.
2. Tap tag chips to filter (Any/All toggle when 2+ selected). Search and tags combine with AND.
3. Result cards show a "Has paneer" hint when the match came only from ingredients.
4. State is mirrored to the URL so Back/Forward and refresh keep it.

### F5 — Edit or delete a dish
1. Dish detail → **Edit** → same form, prefilled → **Save dish**.
2. Delete → confirm dialog states how many planned meals use it → on confirm those slots become empty; photo removed.

### F6 — Manage tags
1. Tags page lists system tags (lock icon, not editable) and custom tags.
2. **New tag**: name + color. Edit renames/recolors. Delete removes the tag from all dishes; blocked if any template uses it (message lists those templates).

### F7 — Manage templates
1. Templates → **New template** (or edit). Name, ordered slots built by tapping tag chips; reorder with up/down; remove; mark as default.
2. Delete confirm. Plans created from it remain intact.

### F8 — Generate a plan
1. Plans → **New plan**: choose Day / Week / Month, start date (default today), template, people count, optional name.
2. The form previews each template slot with its pool size; empty pools are flagged before generating.
3. **Generate plan** → server builds the plan atomically → navigate to plan with any warnings shown in a banner.

### F9 — Edit a plan
1. **Swap**: slot menu → Swap dish → picker (filtered to the slot's tag; toggle "Show all dishes") → choose.
2. **Reroll**: slot menu → Reroll → server picks another dish (anti-repeat rules) and the slot updates.
3. **Add meal** at the end of a day → choose a tag → slot appended and auto-filled.
4. **Remove slot** from slot menu.
5. **Reshuffle**: plan menu → "Replace all dishes" or "Fill empty slots only".
6. Rename plan, change start date, change people count (also available on Groceries).
7. Every edit persists immediately; the Groceries tab always reflects the latest plan.

### F10 — Groceries
1. Plan → **Groceries** tab (with direct URL shortcut `/groceries` redirecting to the most recently updated plan).
2. Pick People `1 / 2 / 3 / 4+` — quantities rescale instantly and the choice is saved on the plan.
3. Tick items as they go in the basket; ticked items move to a "Got it" section. "Uncheck all" resets.
4. **Copy list** copies a plain-text list to the clipboard.

### F11 — Settings and delete account
1. Settings: edit display name, view email, send password-reset email, sign out.
2. Delete account: type `DELETE` to confirm → all data and photos removed → `/login`.

---

## 6. Screen specifications

Conventions: **Route**, **Purpose**, **Content**, **Behavior**, **States** (L = loading skeleton, E = empty, X = error with "Try again"). Visual layout and wireframes: `04`. Copy strings: `04` §9.

### S1 Login — `/login`
- **Content:** email, password, "Log in" (primary), "Continue with Google", links to Sign up and Forgot password.
- **Behavior:** Supabase `signInWithPassword` / `signInWithOAuth`. Inline errors: invalid credentials; unconfirmed email ("Confirm your email first" + "Resend email").
- **Validation:** email format; password non-empty.
- **Guard:** authenticated users visiting `/login` are redirected to `/`.

### S2 Sign up — `/signup`
- **Content:** display name (optional), email, password (min 8, show/hide), "Create account", Google button, link to Log in.
- **Behavior:** `signUp`. Confirmation on → "Check your inbox" panel. Confirmation off (local dev) → signed in.
- **Validation:** password ≥ 8 chars; email format.
- **Duplicate emails:** with confirmation on, Supabase hides duplicates (it returns success), so show the same "Check your inbox" panel. With confirmation off (local dev), show "That email already has an account. Log in instead."

### S3 Forgot password — `/forgot-password`
- Email field + "Send reset link". Always shows the same success message ("If an account exists, we've sent a link") to avoid account enumeration.

### S4 Reset password — `/reset-password`
- Requires an active recovery session; otherwise redirects to `/forgot-password`. New password (min 8) + confirm → `updateUser` → toast → `/`.

### S5 Dishes (dictionary) — `/dishes`
- **Content:** page title "Your dishes" + total count; search input; tag filter chips (all tags); Match toggle (Any | All) visible only when ≥ 2 tags selected; sort control; result count; responsive grid of dish cards; "Add dish" (button on ≥ 768 px, floating button on mobile).
- **Search:** instant (no submit, no debounce on the filtering itself), matches dish names and ingredient names; algorithm in 03 §4. Placeholder "Search dishes or ingredients". `/` focuses the field on desktop. Clear (×) button.
- **Sort:** "A–Z" (default), "Newest". When the query is non-empty the order is "Best match" and the sort control shows that label, disabled.
- **Card:** photo (4:3, placeholder if none), name (max 2 lines), up to 2 tag chips + "+N", and — when the dish matched only through ingredients — a line "Has {ingredient}" (max 2 names).
- **URL state:** `?q=…&tags=id1,id2&match=any|all&sort=name|newest` kept in sync with `replace` navigation.
- **States:** L = 6 skeleton cards. E (no dishes) = "Add your first dish" panel. E (no matches) = "No dishes match" + "Clear filters". X = retry.

### S6 Dish detail — `/dishes/[id]`
- **Content:** photo/placeholder, name, tag chips, Edit, Delete (in overflow menu on mobile); **Servings preview** (`1 2 3 4+`, view-only, default 1, not saved, `4+` reveals stepper 4–20); ingredient list (quantity × servings + unit; `pinch` items show "a pinch" unscaled); instructions (plain text, line breaks preserved); YouTube block (thumbnail facade → loads privacy-enhanced embed on tap; "Open on YouTube" link).
- **Label:** under the ingredient heading: "Per person" when servings = 1, otherwise "For {n} people".
- **Delete:** confirm dialog "Delete {name}?" + text "It's used in {n} planned meals. Those meals will become empty." (omit sentence when n = 0). Buttons "Keep dish" / "Delete dish".
- **States:** L skeleton; X = "Dish not found" (404) with link back to Dishes.

### S7 Dish form — `/dishes/new`, `/dishes/[id]/edit`
Fields and rules:

| Field | Control | Rules |
|---|---|---|
| Photo | Tap area (opens file/camera picker, `image/jpeg,image/png,image/webp`) | Optional. Browser downsizes to ≤ 1200 px and re-encodes (WebP preferred, JPEG fallback); input ≤ 15 MB; stored ≤ 2 MB. Replace and Remove buttons. Preview shown 4:3 cover. |
| Name | Text | Required, 1–80. |
| Tags | Chip multi-select + "New tag" | ≤ 8. Hint if none: "Add a tag so this dish can be picked for meal plans." |
| Ingredients | Repeating rows | ≥ 1 row, ≤ 40. Row = name combobox, quantity, unit segmented control (`g ml pcs pinch`), remove. Quantity hidden for `pinch`. |
| Instructions | Textarea | Optional, ≤ 8000; counter appears at 90%. |
| YouTube link | URL | Optional; validated on blur; valid link shows thumbnail preview. |

Behavior:
- **Ingredient autocomplete:** after 1 typed character, up to 8 suggestions from the user's previously used ingredient names (ranking in 03 §4.4). Choosing a suggestion fills the canonical spelling and, if the unit has not been touched on that row, sets the unit to that ingredient's most used unit. Free text is always allowed.
- **Duplicate warning (non-blocking):** two rows with the same `(normalized name, unit)` → inline note "Salt (g) appears twice. They'll be added together."
- **Enter** in an ingredient name field adds a new row below and focuses it.
- **Unsaved changes:** leaving with edits asks "Discard changes?".
- **Save:** `POST/PUT` dish JSON, then (if a new photo was chosen) `PUT /dishes/:id/image`. If the photo upload fails after the dish saved: toast "Dish saved, but the photo didn't upload", navigate to the edit screen.
- **States:** edit mode L skeleton; X "Dish not found".

### S8 Plans — `/plans`
- **Content:** title "Your plans"; **New plan** button; plan cards sorted by last updated.
- **Card:** name, timeframe pill (Day/Week/Month), date range, "{n} people", "{filled} planned · {empty} empty" (empty part omitted when 0), overflow menu (Open, Rename, Delete).
- **States:** E = "Plan your first week" panel with **New plan**; if the user has no dishes, the panel says "Add a few dishes first" with link to `/dishes/new`.

### S9 New plan — `/plans/new`
- **Fields:** Timeframe (segmented: Day · Week · Month; helper text "1 day / 7 days / 30 days", default Week); Start date (date input, default today in local time); Template (select, default template preselected); People (`1 2 3 4+`, default = most recent plan's people count else 1); Plan name (optional; placeholder shows the auto name, see 03 §8).
- **Slot preview:** one row per template slot: tag chip + "{n} dishes". Pool of 0 shows a warning row "No dishes with this tag — these meals will stay empty." Pool of 1 with more than one such slot over the plan shows "Only 1 dish — it will repeat."
- **Primary action:** **Generate plan**. Disabled with explanation when the user has 0 dishes or 0 templates (each with a link to fix it).
- **On success:** navigate to `/plans/{id}`; warnings come back from the API and show as a banner on the plan.

### S10 Plan detail — Schedule tab — `/plans/[id]`
- **Header:** plan name (editable via menu → Rename), date range, timeframe pill, people count; overflow menu: Rename, Change start date, Reshuffle dishes…, Delete plan. Tabs: **Schedule | Groceries**.
- **Banner (when any slot is empty):** "{n} meals are empty. {reason}" with **Fill empty slots**. Reason examples: "No dishes have the tag Shake." Banner is derived from current slots, not stored.
- **Day (1 day):** one day card. **Week:** desktop = 7 columns; mobile = date strip + one day at a time. **Month:** desktop = rows of 7 day cards ("Days 1–7", "8–14", …, last row has 2 cards); mobile = scrollable date strip + one day at a time.
- **Day card:** header "Mon 1 Dec" with "Day 1"; slot list in position order; **Add meal** at the bottom.
- **Slot row:** tag chip; dish thumbnail (48 px) + name, or "Empty — choose a dish" button; **⋯** menu: **Swap dish**, **Reroll** (label "Pick for me" when empty), **View recipe**, **Remove meal**.
- **Swap picker** (dialog on desktop, bottom sheet on mobile): search field (same search as S5), tag chips with the slot's tag preselected, toggle **Show all dishes** (off by default; on when the pool is empty), result list; tap a dish to apply.
- **Add meal:** menu of tag chips (all tags) → slot appended to that day and auto-filled. Disabled with tooltip at 12 slots.
- **Reshuffle dialog:** radio "Replace all dishes" (warns that manual swaps will be lost) / "Fill empty slots only"; **Reshuffle** button.
- **Optimistic updates:** swap/remove update the UI immediately and roll back with an error toast on failure; reroll shows a spinning icon until the server responds.
- **States:** L skeleton days; X retry; 404 "Plan not found".

### S11 Groceries tab — `/plans/[id]/groceries`
- **Top (sticky):** **People** toggle (`1 2 3 4+`; `4+` reveals stepper 4–20); summary "{n} items for {people} people".
- **List:** unchecked items alphabetical by name then unit (g, ml, pcs, pinch). Row = checkbox · name · quantity+unit (right-aligned). `pinch` rows: "Salt (pinch)" and no quantity. Checked items move to a **Got it ({n})** section below, expanded.
- **Actions:** **Copy list** (plain text, one item per line, `Name — qty unit`, pinch lines `Name (pinch)`), **Uncheck all** (hidden when none checked).
- **Behavior:** toggling People rescales instantly on the client (base-1 quantities × people) and saves via `PATCH /plans/:id` in the background (rollback on error). Check state saves per toggle (debounced 400 ms, `PUT …/grocery/checked`).
- **Empty:** plan has no planned dishes → "Nothing to buy yet. Pick dishes for your meals first." with link to Schedule.
- **Footer note:** "Totals only. YouChoose doesn't track what you already have."

### S12 Groceries shortcut — `/groceries`
- Bookmark/direct-URL shortcut: redirects to `/plans/{mostRecentlyUpdatedPlanId}/groceries`, or `/plans` when the user has no plans yet (per `DEC-004`).

### S13 Templates — `/templates`
- Cards: name, "Default" badge, slot chips in order; menu: Edit, Make default, Delete. **New template** button.
- Delete confirm. If the default is deleted, the most recently updated remaining template becomes default.
- **E:** "Create a daily template" panel.

### S14 Template editor — `/templates/new`, `/templates/[id]`
- **Fields:** Name (1–40); slot list (ordered rows: tag chip, ↑, ↓, remove); "Add a slot" chip row (tap a tag to append; max 12); "Use as my default" switch.
- **Summary line:** "{n} meals a day: 2 Light Meal, 1 Heavy Meal…" (grouped counts).
- **Validation:** ≥ 1 slot; unique name.

### S15 Tags — `/tags`
- Two sections: **Built-in** (6, lock icon, no actions) and **Your tags**. Row: color dot, name, dish count, Edit, Delete.
- **New tag / Edit dialog:** name (1–24), color swatch picker (8 colors).
- **Delete:** confirm "Delete {tag}? It'll be removed from {n} dishes." If used by templates: error dialog "Remove {tag} from these templates first: {names}" (links).

### S16 Settings — `/settings`
- Display name (save), Email (read-only), "Send password reset email" (hidden for Google-only accounts), Sign out, **Danger zone:** Delete account (dialog: type `DELETE`).

### Global
- **App shell:** sidebar ≥ 1024 px, icon rail 768–1023, bottom nav < 768 (see 04 §6).
- **404 / error pages:** friendly message, "Back to Dishes".
- **Auth guard:** unauthenticated access to `(app)` routes → `/login?next=<path>`.

---

## 7. Acceptance criteria

Each criterion is independently testable. IDs are referenced in code comments, PRs and `06`.

### Accounts and isolation
- **AC-AUTH-01** A new user can sign up with email+password and (when confirmation is on) must confirm before access.
- **AC-AUTH-02** Google sign-in creates/links an account and lands on `/`.
- **AC-AUTH-03** Password reset email → link → new password works; reset page without a recovery session redirects away.
- **AC-AUTH-04** Unauthenticated visits to any `(app)` route redirect to `/login?next=…`; API calls return 401.
- **AC-ISO-01** With two users A and B, B cannot read, update or delete any of A's dishes, tags, templates, plans, slots or images — via API (404) **and** directly via Supabase client (RLS returns nothing / rejects).
- **AC-ISO-02** B cannot attach A's tag/dish/template to B's own rows (rejected).
- **AC-ISO-03** B cannot fetch A's image path (signed-URL creation fails; direct storage access denied).
- **AC-ISO-04** Deleting an account removes all of that user's rows and storage objects and nothing else.

### Tags
- **AC-TAG-01** Every user sees exactly the 6 system tags; they cannot be renamed, recolored or deleted (403 `SYSTEM_TAG_IMMUTABLE`).
- **AC-TAG-02** Custom tag names are unique case-insensitively across system + own tags (409 `TAG_NAME_TAKEN`).
- **AC-TAG-03** Deleting a custom tag removes it from all dishes; plan slots keep their `tagName` snapshot and tag becomes null.
- **AC-TAG-04** Deleting a tag used by a template is refused (409 `TAG_IN_USE_BY_TEMPLATE`) with template names listed.
- **AC-TAG-05** Max 30 custom tags enforced.

### Dishes and images
- **AC-DISH-01** A dish can be created with name, ≥ 1 ingredient, optional tags/instructions/YouTube link/photo.
- **AC-DISH-02** Units are limited to `g`, `ml`, `pcs`, `pinch` in UI, API and DB.
- **AC-DISH-03** A `pinch` ingredient is stored with quantity 1 regardless of input.
- **AC-DISH-04** Editing a dish replaces its ingredients and tags atomically (no partial state on failure).
- **AC-DISH-05** Deleting a dish sets its plan slots to empty, removes its photo object, and reports the affected-slot count beforehand.
- **AC-DISH-06** Invalid YouTube URLs (other hosts, no video id) are rejected; valid ones in `watch?v=`, `youtu.be/`, `shorts/`, `embed/` forms are accepted and a video id is stored.
- **AC-DISH-07** Detail view shows servings preview scaling g/ml/pcs linearly and never scaling `pinch`; stored values are unchanged.
- **AC-IMG-01** Uploading a JPEG/PNG/WebP up to 15 MB results in a stored image ≤ 2 MB, longest edge ≤ 1200 px.
- **AC-IMG-02** Non-image or oversize (> 2 MB at the server) uploads are rejected (415 / 413).
- **AC-IMG-03** A dish without a photo shows the deterministic placeholder in every place a photo would appear.
- **AC-IMG-04** Replacing a photo deletes the old object; removing a photo clears the path.

### Search and filter
- **AC-SRCH-01** Typing `paneer` returns every dish with "paneer" in its name **or** any ingredient name, updating on every keystroke with no network request.
- **AC-SRCH-02** Matching is case-insensitive, whitespace-trimmed and diacritic-insensitive for Latin letters (`jalapeno` finds `Jalapeño`) and leaves non-Latin scripts intact.
- **AC-SRCH-03** Multi-word queries require every word to match the name or an ingredient (AND across words).
- **AC-SRCH-04** Ranking follows 03 §4.3 (name matches outrank ingredient-only matches); ties by name A–Z.
- **AC-SRCH-05** Tag filter with Any returns dishes having at least one selected tag; All returns dishes having every selected tag; combined with search by AND.
- **AC-SRCH-06** Dishes matched only via ingredients show "Has {ingredient}".
- **AC-SRCH-07** Search/filter/sort state round-trips through the URL.
- **AC-ING-01** Ingredient autocomplete suggests previously used names (prefix matches first, then contains), canonical spelling = most-used spelling, max 8.

### Templates
- **AC-TPL-01** Every new user has a default "Standard day" template.
- **AC-TPL-02** Templates keep slot order; slots may repeat a tag; 1–12 slots; ≤ 10 templates.
- **AC-TPL-03** Exactly one default template exists whenever the user has ≥ 1 template.
- **AC-TPL-04** Deleting a template never alters existing plans.

### Generator and plan editing
- **AC-GEN-01** Day produces 1 day, Week 7 days, Month 30 days from `startDate`, each with one slot per template slot in order.
- **AC-GEN-02** Each non-empty slot's dish carries the slot's tag.
- **AC-GEN-03** If a tag's pool has ≥ 2 dishes, no dish is used in two consecutive slots **of that tag**.
- **AC-GEN-04** Where possible, a dish is not used twice on the same day and not in two chronologically adjacent slots (tiers in 03 §5.2); when impossible the plan still generates.
- **AC-GEN-05** In a single-tag scenario with pool ≥ 2, usage counts differ by at most 1 across the pool.
- **AC-GEN-06** An empty pool yields empty slots (never an error) and an `EMPTY_TAG_POOL` warning with affected-slot count.
- **AC-GEN-07** A pool of 1 yields a `SINGLE_DISH_REPEATS` warning when the tag has more than one slot in the plan.
- **AC-GEN-08** The same input and seed produce the identical plan (deterministic RNG); each generation stores its seed.
- **AC-GEN-09** Generating with 0 dishes or an invalid/foreign template is refused (422 `NO_DISHES_AVAILABLE` / 404).
- **AC-GEN-10** Plan creation is atomic: failure leaves no partial plan.
- **AC-EDIT-01** Swap accepts any of the user's dishes (not only tag matches) and persists.
- **AC-EDIT-02** Reroll never returns the slot's current dish unless it is the only one in the pool (then `rerolled:false`, reason `ONLY_ONE_DISH`).
- **AC-EDIT-03** Add meal appends a slot to the chosen day (max 12), auto-filled with the single-slot algorithm; remove deletes the slot.
- **AC-EDIT-04** Reshuffle "all" reassigns every slot's dish and keeps slot structure; "empty" changes only empty slots.
- **AC-EDIT-05** Rename, start-date change (dates recomputed), people change, and delete work and update `updatedAt`.
- **AC-EDIT-06** Deleting a dish or custom tag never deletes slots (NN-12).

### Groceries
- **AC-GRO-01** The list aggregates every dish occurrence in the plan (a dish used 3× contributes 3×).
- **AC-GRO-02** Quantities for `(normalized name, unit)` with unit g/ml/pcs are summed using exact thousandths arithmetic; display ≤ 2 decimals, trailing zeros trimmed.
- **AC-GRO-03** Names match case-insensitively after trim/collapse; display name is the first chronological spelling with first letter capitalized.
- **AC-GRO-04** Same name in different units yields separate adjacent lines, never converted (NN-05).
- **AC-GRO-05** Every `pinch` ingredient yields exactly one line `Name (pinch)` with no quantity, independent of occurrences and People count (NN-06).
- **AC-GRO-06** People toggle multiplies g/ml/pcs linearly (`2` = ×2 … `4+` stepper up to 20), never `pinch`; change is instant and persists on the plan.
- **AC-GRO-07** Empty slots contribute nothing; a plan with no dishes shows the empty state.
- **AC-GRO-08** Check state persists per plan by item key and survives People changes; stale keys are pruned on save.
- **AC-GRO-09** Copy list produces the documented plain-text format.
- **AC-GRO-10** No pantry or unit-conversion UI exists (NN-08).

### UI, accessibility, performance
- **AC-UI-01** Every screen is usable at 360, 768 and 1280 px with no horizontal page scroll.
- **AC-UI-02** All primary/secondary buttons show the 3D press behavior in `04` §4.2; reduced-motion removes the bounce.
- **AC-UI-03** No gamification progression elements anywhere (NN-10).
- **AC-A11Y-01** All interactive elements are keyboard-reachable with a visible focus ring; dialogs trap focus and close on Esc.
- **AC-A11Y-02** Text contrast ≥ 4.5:1 (≥ 3:1 for large text and UI borders) on all token pairings used.
- **AC-A11Y-03** Form errors are announced (`aria-live`) and associated with fields.
- **AC-PERF-01** Dictionary search filters 500 dishes in < 16 ms per keystroke on a mid-range phone (measured in unit benchmark with 500 dishes × 15 ingredients).
- **AC-PERF-02** Plan generation for a Month completes in < 1.5 s end-to-end (p95) on production.
- **AC-PERF-03** Images use lazy loading; list screens never fetch full dish detail per card.

---

## 8. Non-functional requirements

| Area | Requirement |
|---|---|
| Browsers | Last 2 versions of Chrome, Safari (iOS 16+), Firefox, Edge |
| Security | HTTPS only; RLS on all tables; Zod validation on all inputs; Origin check on mutations; security headers (05 §6) |
| Privacy | Per-user data only; account deletion removes everything; no third-party analytics in v1 |
| Reliability | Atomic multi-row writes via RPC; idempotent deletes; graceful degradation of orphaned references |
| Observability | Structured server logs without PII; error boundary on every route group |

---

## 9. Future extension points (not built in v1)

- **AI recipe generation (v2):** reserve the idea of a `POST /api/v1/dishes/draft` endpoint that returns an unsaved dish draft in the existing `Dish` save shape; the form would prefill from it. Build nothing in v1 — no endpoint, no button, no folder.
- Grocery sub-range (a subset of days of a plan), store/aisle grouping, plan sharing, dark theme, additional locales.
