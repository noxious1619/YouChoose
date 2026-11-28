# 02 — Data Model

Database: Supabase Postgres. Conventions: `snake_case` names, `uuid` primary keys (`gen_random_uuid()`), `timestamptz` timestamps, all user-owned tables carry `user_id`, RLS enabled everywhere. Migrations are forward-only SQL files in `supabase/migrations/`. This document defines the schema exactly; the agent writes the SQL.

---

## 1. Entity-relationship overview

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1:1"
  AUTH_USERS ||--o{ DISHES : owns
  AUTH_USERS ||--o{ TAGS : "owns custom"
  AUTH_USERS ||--o{ MEAL_TEMPLATES : owns
  AUTH_USERS ||--o{ MEAL_PLANS : owns
  DISHES ||--|{ DISH_INGREDIENTS : has
  DISHES ||--o{ DISH_TAGS : tagged
  TAGS ||--o{ DISH_TAGS : labels
  MEAL_TEMPLATES ||--|{ MEAL_TEMPLATE_SLOTS : ordered
  TAGS ||--o{ MEAL_TEMPLATE_SLOTS : "slot tag"
  MEAL_PLANS ||--o{ MEAL_PLAN_SLOTS : contains
  TAGS |o--o{ MEAL_PLAN_SLOTS : "slot tag (nullable)"
  DISHES |o--o{ MEAL_PLAN_SLOTS : "assigned dish (nullable)"
  MEAL_TEMPLATES |o--o{ MEAL_PLANS : "created from (nullable)"
```

Lifecycle summary:

| When this is deleted… | …this happens |
|---|---|
| auth user | everything owned cascades (profile, dishes, tags, templates, plans) |
| dish | its ingredients + dish_tags cascade; plan slots keep existing with `dish_id = NULL` |
| custom tag | `dish_tags` rows cascade; plan slots keep existing with `tag_id = NULL` (name kept in `tag_name`); **blocked** (FK `RESTRICT`) while any template slot references it |
| template | its slots cascade; plans keep existing with `template_id = NULL` |
| plan | its slots cascade |

---

## 2. Enums

| Enum | Values |
|---|---|
| `ingredient_unit` | `g`, `ml`, `pcs`, `pinch` |
| `plan_timeframe` | `day`, `week`, `month` |
| `tag_color` | `leaf`, `sky`, `tomato`, `sun`, `tangerine`, `grape`, `bubblegum`, `teal` |

---

## 3. Tables

Legend: **PK** primary key · **FK** foreign key · **NN** not null · **UQ** unique. Text length checks use `char_length`.

### 3.1 `profiles`
| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK, FK → `auth.users(id)` ON DELETE CASCADE |
| `display_name` | text | NULL; check `char_length ≤ 40` |
| `created_at` | timestamptz | NN default `now()` |
| `updated_at` | timestamptz | NN default `now()` (trigger `set_updated_at`) |

### 3.2 `tags`
System tags have `user_id IS NULL`; custom tags have an owner.

| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK default `gen_random_uuid()` (system tags use fixed ids, §8) |
| `user_id` | uuid | NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `name` | text | NN; check `char_length BETWEEN 1 AND 24`; no control characters |
| `name_normalized` | text | NN; computed by the API with `normalize()` (03 §3.1); check `name_normalized = btrim(name_normalized) AND char_length ≥ 1` |
| `color` | tag_color | NN |
| `system_rank` | smallint | NULL; set only for system tags (1–6) for stable ordering; check `(user_id IS NULL) = (system_rank IS NOT NULL)` |
| `created_at` | timestamptz | NN default `now()` |

Indexes / constraints:
- UQ partial: `(name_normalized)` WHERE `user_id IS NULL` (system names unique)
- UQ partial: `(user_id, name_normalized)` WHERE `user_id IS NOT NULL`
- Trigger `tags_block_system_name_collision` (BEFORE INSERT/UPDATE on custom rows): raise an error with code `TAG_NAME_TAKEN` if a **system** tag has the same `name_normalized`.
- Index `(user_id)`.

### 3.3 `dishes`
| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK default `gen_random_uuid()` |
| `user_id` | uuid | NN, FK → `auth.users(id)` ON DELETE CASCADE |
| `name` | text | NN; check `char_length BETWEEN 1 AND 80` |
| `name_normalized` | text | NN (API-computed; used for sorting and tie-breaks) |
| `instructions` | text | NULL; check `char_length ≤ 8000` |
| `youtube_url` | text | NULL; check `char_length ≤ 200` |
| `youtube_video_id` | text | NULL; check `~ '^[A-Za-z0-9_-]{11}$'`; check `(youtube_url IS NULL) = (youtube_video_id IS NULL)` |
| `image_path` | text | NULL; storage object path inside bucket `dish-images` (§6); check `char_length ≤ 300` |
| `created_at` / `updated_at` | timestamptz | NN default `now()`; `updated_at` via trigger |

Constraints/indexes: **UQ `(id, user_id)`** (target for composite FKs); index `(user_id, created_at DESC)`.

### 3.4 `dish_ingredients`
| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK default `gen_random_uuid()` |
| `dish_id` | uuid | NN |
| `user_id` | uuid | NN |
| `position` | smallint | NN; check `≥ 0`; UQ `(dish_id, position)` |
| `name` | text | NN; check `char_length BETWEEN 1 AND 60` (stored trimmed, internal whitespace collapsed, original case) |
| `name_normalized` | text | NN (API-computed) |
| `quantity` | numeric(8,3) | NN; check `quantity ≥ 0.001` (max 99,999.999 by type); **check `unit <> 'pinch' OR quantity = 1`** |
| `unit` | ingredient_unit | NN |

FK: `(dish_id, user_id)` → `dishes(id, user_id)` ON DELETE CASCADE.
Indexes: `(dish_id, position)`; `(user_id, name_normalized)` (autocomplete and usage counts).

> Quantity is **per 1 person** (NN-03). Nothing in the database ever stores a scaled quantity.

### 3.5 `dish_tags`
| Column | Type | Constraints |
|---|---|---|
| `dish_id` | uuid | NN |
| `tag_id` | uuid | NN, FK → `tags(id)` ON DELETE CASCADE |
| `user_id` | uuid | NN |

PK `(dish_id, tag_id)`. FK `(dish_id, user_id)` → `dishes(id, user_id)` ON DELETE CASCADE. Index `(tag_id)`. Limit ≤ 8 per dish enforced in `save_dish`.

### 3.6 `meal_templates`
| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK default `gen_random_uuid()` |
| `user_id` | uuid | NN, FK → `auth.users(id)` ON DELETE CASCADE |
| `name` | text | NN; check `char_length BETWEEN 1 AND 40` |
| `name_normalized` | text | NN; UQ `(user_id, name_normalized)` |
| `is_default` | boolean | NN default `false` |
| `created_at` / `updated_at` | timestamptz | NN default `now()`; trigger for `updated_at` |

Constraints: **UQ `(id, user_id)`**; **UQ partial `(user_id)` WHERE `is_default`** (at most one default per user).

### 3.7 `meal_template_slots`
| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK default `gen_random_uuid()` |
| `template_id` | uuid | NN |
| `user_id` | uuid | NN |
| `position` | smallint | NN; check `BETWEEN 0 AND 11`; UQ `(template_id, position)` |
| `tag_id` | uuid | NN, FK → `tags(id)` **ON DELETE RESTRICT** |

FK `(template_id, user_id)` → `meal_templates(id, user_id)` ON DELETE CASCADE. Index `(tag_id)` (supports the in-use check).

### 3.8 `meal_plans`
| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK default `gen_random_uuid()` |
| `user_id` | uuid | NN, FK → `auth.users(id)` ON DELETE CASCADE |
| `name` | text | NN; check `char_length BETWEEN 1 AND 60` |
| `timeframe` | plan_timeframe | NN |
| `num_days` | smallint | NN; check `(timeframe='day' AND num_days=1) OR (timeframe='week' AND num_days=7) OR (timeframe='month' AND num_days=30)` |
| `start_date` | date | NN; check `BETWEEN '2000-01-01' AND '2100-12-31'` |
| `end_date` | date | **generated always** as `start_date + (num_days - 1)` stored |
| `people_count` | smallint | NN default 1; check `BETWEEN 1 AND 20` |
| `template_id` | uuid | NULL, FK → `meal_templates(id)` ON DELETE SET NULL (reference only) |
| `seed` | integer | NN (RNG seed used for the last full generation/reshuffle) |
| `checked_grocery_keys` | text[] | NN default `'{}'`; check `cardinality ≤ 500` |
| `created_at` / `updated_at` | timestamptz | NN default `now()`; trigger for `updated_at` |

Constraints/indexes: **UQ `(id, user_id)`**; index `(user_id, updated_at DESC)`.

### 3.9 `meal_plan_slots`
| Column | Type | Constraints |
|---|---|---|
| `id` | uuid | PK default `gen_random_uuid()` |
| `plan_id` | uuid | NN |
| `user_id` | uuid | NN |
| `day_index` | smallint | NN; check `BETWEEN 0 AND 29` (API additionally enforces `< num_days`) |
| `position` | smallint | NN; check `≥ 0`; UQ `(plan_id, day_index, position)` (gaps allowed after removals) |
| `tag_id` | uuid | NULL, FK → `tags(id)` ON DELETE SET NULL |
| `tag_name` | text | NN; check `char_length BETWEEN 1 AND 24` (snapshot at slot creation; fallback label when `tag_id` is null) |
| `dish_id` | uuid | NULL |

FKs:
- `(plan_id, user_id)` → `meal_plans(id, user_id)` ON DELETE CASCADE
- `(dish_id, user_id)` → `dishes(id, user_id)` **ON DELETE SET NULL (dish_id)** (column-list form; requires Postgres 15+, available on Supabase)

Indexes: `(plan_id, day_index, position)`; `(dish_id)` (usage counts for dish delete confirm).

Trigger `touch_plan_on_slot_change` (AFTER INSERT/UPDATE/DELETE on slots): `UPDATE meal_plans SET updated_at = now() WHERE id = <plan_id>`.

---

## 4. Row Level Security

RLS is **enabled** on every table above. Policies (all `TO authenticated` unless stated). "own" means `user_id = (select auth.uid())`.

| Table | SELECT | INSERT (WITH CHECK) | UPDATE (USING / WITH CHECK) | DELETE |
|---|---|---|---|---|
| `profiles` | `id = auth.uid()` | `id = auth.uid()` | own / own | — (cascade only) |
| `tags` | system (`user_id IS NULL`) **or** own. Also `TO anon`: system rows only (health check) | own (`user_id` must equal `auth.uid()`; never null) | own / own (system rows unreachable because `user_id IS NULL`) | own |
| `dishes` | own | own | own / own | own |
| `dish_ingredients` | own | own | own / own | own |
| `dish_tags` | own | own **and** tag visible: `EXISTS (SELECT 1 FROM tags t WHERE t.id = tag_id)` (the subquery runs under the caller's RLS, so foreign tags are invisible) | — (rows replaced, not updated) | own |
| `meal_templates` | own | own | own / own | own |
| `meal_template_slots` | own | own **and** tag visible (same EXISTS check) | own / own **and** tag visible | own |
| `meal_plans` | own | own **and** (`template_id IS NULL` or template visible via EXISTS) | own / own | own |
| `meal_plan_slots` | own | own **and** (`tag_id IS NULL` or tag visible) | own / own **and** (`tag_id IS NULL` or tag visible) | own |

Defense in depth:
- Composite FKs `(x_id, user_id)` guarantee a child row and its parent belong to the same user, even for `SECURITY DEFINER` code paths.
- All RPCs are `SECURITY INVOKER` (RLS applies) and begin with `IF auth.uid() IS NULL THEN RAISE EXCEPTION …`.
- API handlers still filter by the authenticated user's id explicitly.
- The only `SECURITY DEFINER` function is `handle_new_user()` (fixed `search_path = public`).

---

## 5. Functions, triggers and RPCs

### 5.1 Triggers
| Name | On | Behavior |
|---|---|---|
| `set_updated_at` | `profiles`, `dishes`, `meal_templates`, `meal_plans` BEFORE UPDATE | sets `updated_at = now()` |
| `touch_plan_on_slot_change` | `meal_plan_slots` AFTER I/U/D | bumps the parent plan's `updated_at` |
| `tags_block_system_name_collision` | `tags` BEFORE I/U (custom rows) | rejects names equal (normalized) to a system tag |
| `on_auth_user_created` | `auth.users` AFTER INSERT → `handle_new_user()` (SECURITY DEFINER) | inserts `profiles` row (`display_name` from `raw_user_meta_data` `full_name`/`name`/`display_name` if present) and the starter template (§7) |

### 5.2 RPCs (all callable by `authenticated`, `SECURITY INVOKER`)

All JSON arguments are validated by the API with Zod first; the RPC re-checks limits and ownership.

| RPC | Arguments | Behavior (single transaction) | Returns |
|---|---|---|---|
| `save_dish` | `p_dish_id uuid NULL`, `p_name text`, `p_name_normalized text`, `p_instructions text`, `p_youtube_url text`, `p_youtube_video_id text`, `p_tag_ids uuid[]`, `p_ingredients jsonb` (array of `{name, nameNormalized, quantity, unit}` in display order) | Insert (null id; checks user's dish count < 500) or update (must be own, else raise `NOT_FOUND`). Delete all existing `dish_ingredients` and `dish_tags` of the dish, insert new ones (`position` = array index; `quantity` forced to 1 for `pinch`). Enforce ≤ 40 ingredients, ≥ 1, ≤ 8 tags. Does **not** touch `image_path`. | dish `id` |
| `save_template` | `p_template_id uuid NULL`, `p_name text`, `p_name_normalized text`, `p_is_default boolean`, `p_tag_ids uuid[]` (ordered) | Insert (checks < 10 templates) or update own. Replace its slots (`position` = index; 1–12). If `p_is_default` → clear `is_default` on the user's other templates first, then set. If the user has no default after the operation (e.g., first template) → this one becomes default. | template `id` |
| `create_meal_plan` | `p_plan jsonb` (`name, timeframe, numDays, startDate, peopleCount, templateId, seed`), `p_slots jsonb` (array of `{dayIndex, position, tagId, tagName, dishId}`) | Checks user's plan count < 100. Inserts the plan and all slots. | plan `id` |
| `assign_slot_dishes` | `p_plan_id uuid`, `p_assignments jsonb` (array of `{slotId, dishId}`; `dishId` may be null), `p_seed integer NULL` | Verifies plan is own; updates `dish_id` for each listed slot of that plan in one statement; sets `meal_plans.seed` when `p_seed` given. | number of slots updated |
| `delete_template` | `p_template_id uuid` | Deletes the own template; if it was default and others remain → makes the most recently updated remaining template default. | void |

Single-row operations (slot swap, add slot, remove slot, plan rename/people/start date, grocery checks, tag CRUD) use plain table statements via the user-session client; they are atomic by nature.

---

## 6. Image storage strategy

| Item | Decision |
|---|---|
| Provider | Supabase Storage |
| Bucket | `dish-images`, **private** (`public = false`) |
| Bucket limits | `file_size_limit = 2097152` (2 MB); `allowed_mime_types = ['image/webp','image/jpeg','image/png']` |
| Object path | `{user_id}/{dish_id}/{random_uuid}.{ext}` (`ext` from sniffed type: `webp`/`jpg`/`png`). A fresh random name per upload prevents stale caching. |
| DB reference | `dishes.image_path` holds the path; `NULL` = no photo |
| Storage RLS (`storage.objects`) | For `authenticated`, `SELECT/INSERT/UPDATE/DELETE` allowed only when `bucket_id = 'dish-images' AND (storage.foldername(name))[1] = (select auth.uid())::text` |
| Delivery | API returns `imageUrl` = **signed URL, TTL 3600 s**, created in one batch per list call (`createSignedUrls`). Client treats URLs as expiring: TanStack Query `staleTime` 30 min; on `<img>` error → invalidate the dish queries once. |
| Client processing (before upload) | Decode with EXIF orientation applied (`createImageBitmap(file, { imageOrientation: 'from-image' })`) → scale so longest edge ≤ **1200 px** (never upscale) → encode **WebP quality 0.8**; if the browser returns a non-WebP blob, encode **JPEG quality 0.82** → if > 2 MB re-encode once at quality 0.6 → if still > 2 MB show error. Raw input over 15 MB is rejected before decoding. Re-encoding strips EXIF/GPS metadata. |
| Server validation (`PUT /dishes/:id/image`) | `multipart/form-data` field `file`; reject > 2 MB (413 `PAYLOAD_TOO_LARGE`); sniff magic bytes (not the client MIME) and reject anything but WebP/JPEG/PNG (415 `UNSUPPORTED_MEDIA_TYPE`); never accept SVG. |
| Replace | Upload new object → update `image_path` → delete old object (best effort; failure logged, not surfaced). |
| Delete dish | After the DB delete succeeds, delete the object (best effort). |
| Delete account | Remove all objects under `{user_id}/` via the admin client, then delete the auth user. |
| Orphans | Best-effort deletes can leave orphans on rare failures; acceptable in v1 (future: periodic sweep). |
| Thumbnails | None in v1 (Supabase image transformations are not on the free plan). One 1200 px WebP serves every view; list views use `loading="lazy"` and `decoding="async"`. |
| Fallback | No `image_path` → placeholder tile (04 §5.9), deterministic color from `hash(dish.id) mod 6`. |

---

## 7. Starter data created at signup

Inside `handle_new_user()`:

1. `profiles` row.
2. Template **"Standard day"** (`is_default = true`) with slots in this order: `Light Meal`, `Heavy Meal`, `Light Snack`, `Heavy Meal` (using the fixed system tag ids from §8).

No starter dishes or custom tags are created.

---

## 8. Seed data — system tags (created in a migration, not `seed.sql`)

Fixed ids so every environment matches and starter templates can reference them.

| `system_rank` | id | name | `color` |
|---|---|---|---|
| 1 | `00000000-0000-4000-8000-000000000001` | Heavy Meal | `tomato` |
| 2 | `00000000-0000-4000-8000-000000000002` | Light Meal | `leaf` |
| 3 | `00000000-0000-4000-8000-000000000003` | Heavy Snack | `tangerine` |
| 4 | `00000000-0000-4000-8000-000000000004` | Light Snack | `sun` |
| 5 | `00000000-0000-4000-8000-000000000005` | Shake | `grape` |
| 6 | `00000000-0000-4000-8000-000000000006` | Juice | `sky` |

All have `user_id = NULL`; `name_normalized` is the normalized lowercase name.

---

## 9. Query-shape notes (for service authors)

| Need | Approach |
|---|---|
| Dictionary index | One query: dishes (id, name, image_path, created_at, updated_at) + aggregated ingredient display names (distinct per dish) + tag ids (via two joined selects merged in code). ≤ 500 dishes × ≤ 40 ingredients — fine without pagination. Signed-URL batch for `image_path`s. |
| Dish detail | Dish + ordered ingredients + tags + `usage.plannedSlotCount` (`count(*)` on `meal_plan_slots` by `dish_id`). |
| Ingredient autocomplete source | `dish_ingredients` grouped by `name_normalized` with `count(*)`, most frequent spelling (mode of `name`, tie → latest), most frequent `unit`. |
| Plan detail | Plan + slots ordered by `(day_index, position)` + dish id/name/image_path for assigned dishes + tag id/name/color. |
| Grocery | Plan slots (dish ids in chronological order) + `dish_ingredients` for the distinct dish ids → pure `aggregateGrocery()` (03 §7). Never persisted; recomputed on read. |
| Pools for generation | The user's dishes with their tag ids (from the dictionary index query); build `Map<tagId, dishId[]>` in code. |

---

## 10. Migration plan (file order)

| File | Content | Phase |
|---|---|---|
| `0001_enums_and_helpers.sql` | extensions check, enums, `set_updated_at()` | 1 |
| `0002_profiles_and_auth_trigger.sql` | `profiles`, `handle_new_user()` (profile only at first) + trigger | 1 |
| `0003_tags.sql` | `tags`, indexes, collision trigger, system tag seed, policies | 1 |
| `0004_dishes.sql` | `dishes`, `dish_ingredients`, `dish_tags`, policies, `save_dish` | 1 |
| `0005_templates.sql` | `meal_templates`, `meal_template_slots`, policies, `save_template`, `delete_template`; redefine `handle_new_user()` to also create the starter template | 1 |
| `0006_plans.sql` | `meal_plans`, `meal_plan_slots`, touch trigger, policies, `create_meal_plan`, `assign_slot_dishes` | 1 |
| `0007_storage.sql` | bucket `dish-images` + storage policies | 1 |

All migrations land in Phase 1 (schema first) so RLS and RPC integration tests cover the whole model before any UI exists; see `06`.
