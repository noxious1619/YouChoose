# 03 — Core Logic and API Contract

This document is the behavioral source of truth for the API and for every algorithm. Algorithms are given as language-neutral pseudocode and must be implemented as **pure functions** in `src/lib/domain/` with the test vectors listed here.

Contents: §1 Conventions · §2 DTOs · §3 Shared utilities · §4 Dictionary search & filter · §5 Meal generator · §6 Endpoint catalog · §7 Grocery aggregation · §8 Plan naming & dates

---

## 1. API conventions

### 1.1 Base and transport
- Base path: `/api/v1`. JSON in/out (`Content-Type: application/json`), except `PUT /dishes/:id/image` (`multipart/form-data`).
- IDs are UUID strings. Timestamps are ISO-8601 UTC. Dates are `YYYY-MM-DD`. JSON keys are `camelCase`.
- No pagination in v1: list endpoints return full arrays bounded by the limits in `01` §4.
- `GET /api/health` is public and outside `/v1` (§6.9).

### 1.2 Authentication
- Cookie session managed by `@supabase/ssr`. Every `/api/v1/*` handler calls `supabase.auth.getUser()` on the server; no user → `401 UNAUTHENTICATED`.
- All data access uses the **per-request user-session Supabase client** so RLS applies. Handlers additionally scope by the authenticated user id.
- Registration, login, OAuth, password reset and password update are performed **directly by the browser against Supabase Auth** (not through this API). The API exposes only `/me`.

### 1.3 Envelope
```
Success:  { "data": <payload> }                      HTTP 200 / 201
No body:  (empty)                                    HTTP 204 (deletes)
Failure:  { "error": { "code": "STRING", "message": "Human readable", "details": <optional> } }
```

### 1.4 Error catalog
| HTTP | `code` | When |
|---|---|---|
| 400 | `INVALID_JSON` | body is not valid JSON |
| 400 | `VALIDATION_ERROR` | Zod failure; `details: [{ "path": "ingredients.0.unit", "message": "…" }]` |
| 401 | `UNAUTHENTICATED` | no valid session |
| 403 | `BAD_ORIGIN` | mutation without a same-origin `Origin` (§1.5) |
| 403 | `SYSTEM_TAG_IMMUTABLE` | edit/delete of a system tag |
| 404 | `NOT_FOUND` | resource missing **or owned by someone else** (never 403) |
| 409 | `TAG_NAME_TAKEN` | tag name collides (case-insensitive) with a system or own tag |
| 409 | `TAG_IN_USE_BY_TEMPLATE` | deleting a tag referenced by templates; `details.templates: [{id,name}]` |
| 409 | `TEMPLATE_NAME_TAKEN` | duplicate template name for the user |
| 413 | `PAYLOAD_TOO_LARGE` | image > 2 MB |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | image is not WebP/JPEG/PNG (sniffed) |
| 422 | `LIMIT_REACHED` | any limit in `01` §4; `details: { "limit": "dishes", "max": 500 }` |
| 422 | `INVALID_REFERENCE` | body references a tag/dish/template that doesn't exist for this user; `details.field` |
| 422 | `NO_DISHES_AVAILABLE` | generating with an empty dictionary |
| 500 | `INTERNAL` | unexpected; message is generic, details logged server-side |

### 1.5 Origin check (CSRF defense for cookie auth)
For `POST`, `PUT`, `PATCH`, `DELETE`: read the `Origin` header; its host must equal the host of `NEXT_PUBLIC_SITE_URL` (or the request `Host` in local dev). Missing or different → `403 BAD_ORIGIN`. (Skipped only when `NODE_ENV === "test"`.) `GET` never mutates.

### 1.6 Validation
Zod schemas live in `src/lib/validation/` and are shared with client forms. Unknown keys are stripped. Strings are trimmed unless noted. Empty optional strings become `null`.

### 1.7 Handler skeleton (order of operations, not code)
`origin check (mutations) → getUser → parse input (Zod) → service call → map to DTO → ok()/fail()`. Services throw typed domain errors that map 1:1 to §1.4 codes.

---

## 2. DTOs

### TagDTO
| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `name` | string | |
| `color` | `leaf\|sky\|tomato\|sun\|tangerine\|grape\|bubblegum\|teal` | |
| `isSystem` | boolean | `user_id IS NULL` |
| `dishCount` | number | only in `GET /tags` |

`TagRef` = `{ id, name, color }`.

### DishIndexItem (list/search)
`{ id, name, imageUrl: string|null, tagIds: uuid[], ingredientNames: string[], createdAt, updatedAt }` — `ingredientNames` are distinct display names in ingredient order.

### DishDTO (detail)
```json
{
  "id": "…", "name": "Palak paneer",
  "instructions": "Blanch spinach…" ,
  "youtubeUrl": "https://youtu.be/dQw4w9WgXcQ", "youtubeVideoId": "dQw4w9WgXcQ",
  "imageUrl": "https://…signed…" ,
  "tags": [{ "id": "…", "name": "Heavy Meal", "color": "tomato", "isSystem": true }],
  "ingredients": [{ "id": "…", "name": "Spinach", "quantity": 150, "unit": "g" }],
  "usage": { "plannedSlotCount": 3 },
  "createdAt": "…", "updatedAt": "…"
}
```
`instructions`, `youtubeUrl`, `youtubeVideoId`, `imageUrl` may be `null`. `quantity` is a JSON number with ≤ 3 decimals.

### DishSaveBody (POST/PUT)
```json
{
  "name": "Palak paneer",
  "instructions": null,
  "youtubeUrl": null,
  "tagIds": ["…"],
  "ingredients": [{ "name": "Spinach", "quantity": 150, "unit": "g" },
                  { "name": "Salt", "quantity": 1, "unit": "pinch" }]
}
```
Rules: `name` 1–80; `instructions` ≤ 8000; `youtubeUrl` ≤ 200 and parses via §3.2; `tagIds` ≤ 8 unique, each system or own; `ingredients` 1–40; ingredient `name` 1–60 (trim + collapse spaces); `quantity` 0.001–99999.999, ≤ 3 decimals; `unit` ∈ `g|ml|pcs|pinch` (quantity coerced to 1 for `pinch`). The service computes `nameNormalized` for the dish and each ingredient with `normalize()`.

### TemplateDTO
`{ id, name, isDefault, slots: [{ position, tag: TagRef }], createdAt, updatedAt }` — `slots` ordered by `position`.
**TemplateSaveBody:** `{ "name": "Standard day", "isDefault": false, "tagIds": ["tagId", …] }` (ordered; 1–12 entries; repeats allowed).

### PlanSummaryDTO
`{ id, name, timeframe, startDate, endDate, numDays, peopleCount, filledSlots, emptySlots, updatedAt }`

### PlanDTO
```json
{
  "id": "…", "name": "Week of 1 Dec", "timeframe": "week",
  "startDate": "2026-12-01", "endDate": "2026-12-07", "numDays": 7,
  "peopleCount": 2, "templateId": "…", "seed": 1234567,
  "createdAt": "…", "updatedAt": "…",
  "days": [{
    "dayIndex": 0, "date": "2026-12-01",
    "slots": [{
      "id": "…", "position": 0,
      "tag": { "id": "…", "name": "Light Meal", "color": "leaf" },
      "tagName": "Light Meal",
      "dish": { "id": "…", "name": "Veg poha", "imageUrl": "https://…" }
    }]
  }]
}
```
`slot.tag` is `null` when the original custom tag was deleted (UI shows `tagName` muted). `slot.dish` is `null` for empty slots. `days` always has `numDays` entries, each with its slots ordered by `position` (possibly empty array).

### WarningDTO
`{ "code": "EMPTY_TAG_POOL" | "SINGLE_DISH_REPEATS", "tagId": uuid, "tagName": string, "poolSize": number, "affectedSlots": number }`

### GroceryDTO
```json
{
  "planId": "…", "peopleCount": 3,
  "items": [
    { "key": "olive oil|ml", "name": "Olive oil", "unit": "ml", "baseQuantity": 10, "quantity": 30, "checked": false },
    { "key": "salt|pinch",   "name": "Salt",      "unit": "pinch", "baseQuantity": null, "quantity": null, "checked": false }
  ],
  "stats": { "itemCount": 6, "dishCount": 2, "filledSlots": 3, "emptySlots": 0 }
}
```
`baseQuantity` = total for **1 person** (client multiplies for instant People toggling); `quantity` = `baseQuantity × peopleCount`. Both `null` for `pinch`. `dishCount` = distinct dishes used.

---

## 3. Shared domain utilities (`src/lib/domain/`)

### 3.1 `normalize(input) → string`  (NN-07)
Used for ingredient identity, dictionary search, tag/template name uniqueness and every `*_normalized` column.

```
function normalize(input):
  s = NFKC(String(input))
  s = trim(s)
  s = replaceAll(s, /\s+/, " ")          # collapse internal whitespace
  s = toLowerCase(s)                      # locale-invariant
  s = NFD(s)
  s = removeChars(s, U+0300 … U+036F)     # strip Latin combining diacritics ONLY
  s = NFC(s)
  return s
```
Only the U+0300–U+036F block is stripped, so Devanagari and other scripts keep their combining marks.

| Input | Output |
|---|---|
| `"  Tomato  "` | `"tomato"` |
| `"TOMATO"` | `"tomato"` |
| `"Red   Onion"` | `"red onion"` |
| `"Jalapeño"` | `"jalapeno"` |
| `"पनीर"` | `"पनीर"` (unchanged) |
| `""` / `"   "` | `""` (callers reject empty) |

`displayName(raw)` = trim, collapse whitespace, uppercase the first character (`toLocaleUpperCase('en')`), keep the rest as typed. `displayName("tomato  puree") = "Tomato puree"`.

### 3.2 `parseYouTubeUrl(url) → { videoId, canonicalUrl } | null`
```
function parseYouTubeUrl(url):
  u = tryParseURL(trim(url)); if fail or u.protocol not in {http:, https:}: return null
  host = lowercase(u.hostname)
  if host == "youtu.be":                        id = firstPathSegment(u)
  else if host in {"youtube.com","www.youtube.com","m.youtube.com"}:
       if path == "/watch":                     id = u.searchParams.get("v")
       else if path startsWith "/shorts/" or "/embed/" or "/live/":  id = secondPathSegment(u)
       else return null
  else return null
  if id matches /^[A-Za-z0-9_-]{11}$/: return { videoId: id, canonicalUrl: "https://www.youtube.com/watch?v=" + id }
  return null
```
Stored `youtube_url` = the **user's trimmed input**; `youtube_video_id` = parsed id. Embed URL = `https://www.youtube-nocookie.com/embed/{id}`; thumbnail = `https://i.ytimg.com/vi/{id}/hqdefault.jpg`.

| Input | `videoId` |
|---|---|
| `https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s` | `dQw4w9WgXcQ` |
| `https://youtu.be/dQw4w9WgXcQ?si=abc` | `dQw4w9WgXcQ` |
| `https://www.youtube.com/shorts/dQw4w9WgXcQ` | `dQw4w9WgXcQ` |
| `https://vimeo.com/123` | `null` |
| `https://www.youtube.com/watch?v=short` | `null` |

### 3.3 Quantity formatting
Quantities travel as JSON numbers with ≤ 3 decimals and are processed as **integer thousandths** (`milli = round(q × 1000)`) to avoid float error.

```
function formatQuantity(milli, locale):
  hundredths = floor(milli / 10 + 0.5)          # round half up to 2 decimals (milli ≥ 0)
  value = hundredths / 100
  return Intl.NumberFormat(locale, { maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(value)
```
| `milli` | `en-US` output |
|---|---|
| `500` | `0.5` |
| `1500000` | `1,500` |
| `2345` | `2.35` |
| `1004` | `1` |
| `12500` | `12.5` |

Units are displayed as the raw enum: `g`, `ml`, `pcs`. Row text: `"{formatted} {unit}"`. `pinch` has no number. No kg/l conversion (NN-04).

### 3.4 Seeded RNG
```
function mulberry32(seed):                       # seed: integer 0 … 2147483647
  a = seed
  return function next():
    a = (a + 0x6D2B79F5) mod 2^32
    t = a
    t = imul(t XOR (t >>> 15), t OR 1)
    t = t XOR (t + imul(t XOR (t >>> 7), t OR 61))
    return ((t XOR (t >>> 14)) >>> 0) / 4294967296    # float in [0,1)
```
Production seeds come from `crypto.getRandomValues` (reduced to 31 bits). Tests inject fake RNGs (e.g. `() => 0` always picks the first candidate).

`pickIndex(rng, n) = floor(rng() × n)`.

### 3.5 Dates
```
function addDays(dateString, n):        # pure calendar math on YYYY-MM-DD, no timezone
  return formatDate( UTC(year, month-1, day + n) )
function endDate(startDate, numDays) = addDays(startDate, numDays - 1)
```
`numDays`: `day → 1`, `week → 7`, `month → 30`. Display formatting of dates is a UI concern (`Intl.DateTimeFormat`, e.g. `Mon 1 Dec`).

---

## 4. Dictionary search and tag filtering

Implemented once as `filterDishes()` and used by (a) the client over the cached index for instant results and (b) `GET /dishes` on the server. Inputs are the `DishIndexItem[]` from §2 plus query options.

### 4.1 Preparation (memoized per index load)
For each dish compute: `nameNorm = normalize(name)`, `ingNorms = ingredientNames.map(normalize)` (parallel array to `ingredientNames`).

### 4.2 Algorithm
```
function filterDishes(index, { q, tagIds, tagMatch = "any", sort = "name" }):
  tokens = unique( split( normalize(q ?? ""), " " ) ).filter(nonEmpty).slice(0, 6)

  # 1. tag filter
  list = index
  if tagIds nonEmpty:
     if tagMatch == "all": list = list.filter(d => every t in tagIds: d.tagIds includes t)
     else:                 list = list.filter(d => some  t in tagIds: d.tagIds includes t)

  # 2. no query → sort and return
  if tokens empty:
     return sortDishes(list, sort).map(d => ({ dish: d, score: 0, nameMatchedAll: true, matchedIngredientNames: [] }))

  # 3. text match: every token must match the name OR some ingredient (AND across tokens)
  results = []
  for d in list:
     total = 0; nameMatchedAll = true; ok = true
     for tok in tokens:
        ns = nameScore(d.nameNorm, tok)
        is = max over ingNorms of ingredientScore(ing, tok)      # 0 if no ingredients
        best = max(ns, is)
        if best == 0: ok = false; break
        if ns == 0: nameMatchedAll = false
        total += best
     if ok:
        matched = d.ingredientNames.filter((_, i) => tokens.some(t => ingNorms[i].includes(t))).slice(0, 2)
        results.push({ dish: d, score: total, nameMatchedAll, matchedIngredientNames: matched })

  # 4. sort: relevance (the `sort` option is ignored while a query is active)
  sort results by score DESC, then dish.nameNorm ASC (collator "en", sensitivity base, numeric true), then dish.id ASC
  return results
```

### 4.3 Scoring tables
`wordStart(s, t)` = `s` has a word (split on space) that starts with `t`. `startsWith(s,t)` = whole string starts with `t`.

| Function | Condition | Score |
|---|---|---|
| `nameScore(name, t)` | `name == t` | 100 |
| | `startsWith(name, t)` | 80 |
| | `wordStart(name, t)` | 70 |
| | `name` contains `t` | 50 |
| | otherwise | 0 |
| `ingredientScore(ing, t)` | `ing == t` | 40 |
| | `wordStart(ing, t)` (includes starts-with) | 30 |
| | `ing` contains `t` | 20 |
| | otherwise | 0 |

`sortDishes(list, sort)`: `"name"` → `nameNorm` ASC (collator), tie `id`; `"newest"` → `createdAt` DESC, tie `nameNorm` ASC.

### 4.4 Ingredient autocomplete (`GET /ingredients` data, client-side ranking)
```
function suggestIngredients(all, input, limit = 8):
  q = normalize(input); if q == "": return []
  for each item in all (item.nameNormalized, item.usageCount):
     group = 0 if item.nameNormalized startsWith q
           = 1 if wordStart(item.nameNormalized, q)
           = 2 if item.nameNormalized contains q
           = skip otherwise
  sort by group ASC, usageCount DESC, name ASC; take limit
```
Server builds `all` as: group `dish_ingredients` by `name_normalized`; `name` = most frequent raw spelling (tie → most recently created), `usageCount` = row count, `mostUsedUnit` = most frequent unit (tie → `g, ml, pcs, pinch` order).

### 4.5 Test vectors
Index:

| id | name | tags | ingredients |
|---|---|---|---|
| d1 | Paneer Tikka | Heavy Meal | Paneer, Curd, Chilli powder |
| d2 | Palak Paneer | Heavy Meal, Light Meal | Spinach, Paneer |
| d3 | Veg Soup | Light Meal | Carrot, Paneer cubes |
| d4 | Fruit Shake | Shake | Banana, Milk |

| Query / filter | Expected result (in order) |
|---|---|
| `q="paneer"` | d1 (80), d2 (70), d3 (30, hint "Paneer cubes") |
| `q="  PANEER "` | same as above |
| `q="paneer tikka"` | d1 only (150) — d2/d3 fail the `tikka` token |
| `q="spinach"` | d2 (40), hint "Spinach" |
| `q="pan"` | d1 (80), d2 (70), d3 (30) |
| `q="ee"` | d2 (50), d1 (50), d3 (20) — tie broken by name ("palak paneer" < "paneer tikka") |
| `q="xyz"` | empty |
| tags any `[Heavy Meal, Shake]` | d1, d2, d4 (A–Z: Fruit Shake, Palak Paneer, Paneer Tikka) |
| tags all `[Heavy Meal, Light Meal]` | d2 |
| `q="paneer"` + tags any `[Light Meal]` | d2 (70), d3 (30) |
| `sort="newest"` with no query | by `createdAt` DESC |

---

## 5. Meal generator

### 5.1 Terms and inputs
- A **slot** = `{ dayIndex, position, tagId | null, dishId | null }`. `tagId = null` means "any dish" (only occurs after a custom tag was deleted).
- **Chronological order** = sort by `(dayIndex ASC, position ASC)`.
- `pools: Map<tagId, dishId[]>` built from the dictionary; `allDishIds` = every dish id. Pools are sorted by dish id ASC before any random choice (determinism).
- `rng()` → float in [0,1).

### 5.2 Choosing one dish (`pickDish`) — anti-repeat tiers
State carried through a generation pass:
- `useCount[dishId]` — times used so far in this plan
- `usedToday` — dishes used on the current day
- `lastForTag[tagKey]` — last dish assigned to a slot with the same tag (`tagKey = tagId ?? "*"`)
- `prevDish` — dish of the chronologically previous **filled** slot

```
function pickDish(pool, ctx, rng):             # pool sorted ASC, non-empty
  tiers = [
    d => !ctx.usedToday.has(d) && d != ctx.lastForTag && d != ctx.prevDish,   # T1 strictest
    d => !ctx.usedToday.has(d) && d != ctx.lastForTag,                        # T2
    d => d != ctx.lastForTag,                                                 # T3
    d => true                                                                 # T4 unavoidable repeat
  ]
  for rule in tiers:
     cands = pool.filter(rule)
     if cands nonEmpty:
        minUse = min(ctx.useCount[d] ?? 0 for d in cands)
        best   = cands.filter(d => (ctx.useCount[d] ?? 0) == minUse)
        return best[ pickIndex(rng, best.length) ]
```
Guarantees: with pool size ≥ 2, T3 is never empty, so **the same dish is never used in two consecutive slots of the same tag**; T4 is reached only when the pool has exactly one dish. Choosing among minimum-use candidates keeps usage balanced (spread ≤ 1 in the single-tag case).

### 5.3 Whole-plan assignment (`assignDishes`)
Used by generate (mode `all`), reshuffle `all`, and reshuffle `empty`.

```
function assignDishes(slotsChrono, pools, allDishIds, rng, mode):   # mode: "all" | "empty"
  useCount = {}; lastForTag = {}; prevDish = null; usedToday = {}; currentDay = null
  out = []
  for slot in slotsChrono:
     if slot.dayIndex != currentDay: usedToday = {}; currentDay = slot.dayIndex
     key  = slot.tagId ?? "*"
     pool = (slot.tagId == null) ? allDishIds : (pools[slot.tagId] ?? [])
     if mode == "empty" and slot.dishId != null:
         dish = slot.dishId                                   # keep, but register usage below
     else if pool is empty:
         dish = null
     else:
         dish = pickDish(sortAsc(pool),
                         { usedToday, lastForTag: lastForTag[key] ?? null, prevDish, useCount }, rng)
     out.push({ ...slot, dishId: dish })
     if dish != null:
         useCount[dish] += 1; usedToday.add(dish); lastForTag[key] = dish; prevDish = dish
     # an empty slot leaves lastForTag/prevDish unchanged
  return out
```

**Generate:** build `slotsChrono` as `for d in 0..numDays-1, for p in 0..templateSlots.length-1 → { dayIndex: d, position: p, tagId: templateSlots[p].tagId, dishId: null }`, then `assignDishes(..., mode = "all")`.

### 5.4 Warnings
```
function computeWarnings(slots, pools, tagLookup):
  group slots with tagId != null by tagId → count
  for each tagId in group (ordered by system_rank, then name):
     size = (pools[tagId] ?? []).length
     if size == 0:                    emit { code: "EMPTY_TAG_POOL",       tagId, tagName, poolSize: 0,    affectedSlots: count }
     else if size == 1 and count > 1: emit { code: "SINGLE_DISH_REPEATS",  tagId, tagName, poolSize: 1,    affectedSlots: count }
```

### 5.5 Reroll one slot (`pickReplacement`)
Also used for "Pick for me" on empty slots and for auto-filling a newly added slot (with a virtual slot inserted at the end of its day).

```
function pickReplacement(slotsChrono, i, pools, allDishIds, rng):
  target  = slotsChrono[i];  key = target.tagId ?? "*"
  pool    = sortAsc( target.tagId == null ? allDishIds : (pools[target.tagId] ?? []) )
  current = target.dishId
  if pool is empty:                         return { dishId: current, changed: false, reason: "EMPTY_POOL" }
  base = pool.filter(d => d != current)
  if base is empty:                         return { dishId: current, changed: false, reason: "ONLY_ONE_DISH" }

  prevSlot = slotsChrono[i-1]?.dishId ?? null;   nextSlot = slotsChrono[i+1]?.dishId ?? null
  prevSame = dishId of nearest j < i with (slotsChrono[j].tagId ?? "*") == key and dishId != null, else null
  nextSame = dishId of nearest j > i with same key and dishId != null, else null
  sameDay  = set of dishIds of all OTHER slots with dayIndex == target.dayIndex
  useCount = counts of dishIds across all slots EXCEPT slot i

  tiers = [
    d => !sameDay.has(d) && d != prevSlot && d != nextSlot && d != prevSame && d != nextSame,   # R1
    d => !sameDay.has(d) && d != prevSame && d != nextSame,                                     # R2
    d => d != prevSame && d != nextSame,                                                        # R3
    d => true                                                                                   # R4
  ]
  for rule in tiers:
     cands = base.filter(rule)
     if cands nonEmpty:
        minUse = min(useCount[d] ?? 0 for d in cands); best = cands.filter(useCount == minUse)
        return { dishId: best[pickIndex(rng, best.length)], changed: true }
```
Reroll uses a fresh random RNG per call (not the plan seed).

### 5.6 Add a slot
1. Reject if the day already has 12 slots (`LIMIT_REACHED`) or `dayIndex ≥ numDays` (404 `NOT_FOUND`).
2. New slot: `position = (max position on that day, or -1) + 1`, `tagId` = body tag, `tagName` = that tag's name.
3. Insert a virtual slot at that spot in `slotsChrono`, call `pickReplacement` with `current = null`. If `reason = EMPTY_POOL`, the slot is created empty.
4. Persist the slot with the chosen `dishId`.

### 5.7 Reshuffle
- `scope = "all"`: `assignDishes(slotsChrono, …, mode "all")` with a new seed (stored). Slot structure (including user-added slots) is preserved.
- `scope = "empty"`: `assignDishes(…, mode "empty")`; only slots with `dishId == null` can change.
- Persist **only changed slots** via RPC `assign_slot_dishes` (`p_seed` = new seed for `all`; null for `empty`).
- Response: updated `PlanDTO` + `warnings` (§5.4 over current slots).

### 5.8 Test vectors and properties
**Vector G1** (`rng = () => 0`, so the first best candidate is always chosen). Template `[Light Meal, Heavy Meal]`, 3 days. Pools (ids ascending): Light `[a,b,c]`, Heavy `[x,y]`.

| Day | Light slot | Heavy slot |
|---|---|---|
| 0 | a | x |
| 1 | b | y |
| 2 | c | x |

**Vector G2:** pool for tag T is empty → all T slots `dishId = null`; warnings contain `EMPTY_TAG_POOL` with `affectedSlots` = number of T slots.

**Vector G3:** Heavy pool `[x]`, template `[Heavy Meal, Heavy Meal]`, 1 day → both slots `x` (T4), warning `SINGLE_DISH_REPEATS` (`affectedSlots: 2`).

**Property tests** (random pools/seeds, 200 runs each):
1. Every non-null dish carries the slot's tag (or the tag is null).
2. Pool ≥ 2 ⇒ no consecutive same-tag repeat.
3. Single tag, pool ≥ 2 ⇒ `max(useCount) − min(useCount) ≤ 1`.
4. Same seed + same input ⇒ identical output; different seeds usually differ.
5. `mode "empty"` never changes a non-null slot.
6. `pickReplacement` never returns `current` unless pool size is 1 (`changed:false`).
7. Month with 12-slot template runs in < 50 ms.

---

## 6. Endpoint catalog

All endpoints require a session (§1.2) unless stated. `:id` path params are UUIDs; a malformed UUID → 404.

### 6.1 Account
| Method & path | Request | Response | Notes |
|---|---|---|---|
| `GET /me` | — | `{ id, email, displayName: string\|null, provider: "email"\|"google" }` | |
| `PATCH /me` | `{ displayName: string(0–40) }` (empty → null) | same as GET | |
| `DELETE /me` | `{ "confirm": "DELETE" }` | 204 | Uses the admin client: remove storage objects under `{userId}/`, then `auth.admin.deleteUser(userId)`; DB rows cascade. Client then signs out and goes to `/login`. |

### 6.2 Tags
| Method & path | Request | Response | Errors |
|---|---|---|---|
| `GET /tags` | — | `TagDTO[]` — system tags first (by `system_rank`), then custom A–Z; includes `dishCount` | |
| `POST /tags` | `{ name: 1–24, color }` | 201 `TagDTO` | `TAG_NAME_TAKEN`, `LIMIT_REACHED` (30) |
| `PATCH /tags/:id` | `{ name?, color? }` (≥ 1 field) | `TagDTO` | `SYSTEM_TAG_IMMUTABLE`, `TAG_NAME_TAKEN`, `NOT_FOUND` |
| `DELETE /tags/:id` | — | 204 | `SYSTEM_TAG_IMMUTABLE`, `TAG_IN_USE_BY_TEMPLATE` (checks `meal_template_slots`), `NOT_FOUND` |

Tag rename also updates nothing else: plan slots read the live tag name when `tag_id` exists.

### 6.3 Dishes
| Method & path | Request | Response | Errors / notes |
|---|---|---|---|
| `GET /dishes` | optional query: `q`, `tagIds` (comma-separated uuids), `tagMatch=any\|all`, `sort=name\|newest` | `DishSearchResult[]` = `{ dish: DishIndexItem, score, nameMatchedAll, matchedIngredientNames }` | Runs `filterDishes()` (§4) over the user's full index. **The web client calls this with no params once, caches it, and filters locally.** |
| `POST /dishes` | `DishSaveBody` | 201 `DishDTO` | `VALIDATION_ERROR`, `INVALID_REFERENCE` (tag), `LIMIT_REACHED` (500) |
| `GET /dishes/:id` | — | `DishDTO` | `NOT_FOUND` |
| `PUT /dishes/:id` | `DishSaveBody` (full replace; does not change the photo) | `DishDTO` | `NOT_FOUND`, `VALIDATION_ERROR`, `INVALID_REFERENCE` |
| `DELETE /dishes/:id` | — | 204 | Deletes the dish (slots → empty), then the image object. `NOT_FOUND` |
| `PUT /dishes/:id/image` | multipart, field `file` | `{ imageUrl }` | `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `NOT_FOUND`. Flow in `02` §6 (replace semantics). |
| `DELETE /dishes/:id/image` | — | 204 | Clears `image_path`, deletes object. |
| `GET /ingredients` | — | `[{ name, nameNormalized, usageCount, mostUsedUnit }]` | Autocomplete source (§4.4). |

Dish create/update service: Zod parse → coerce `pinch` quantity → compute normalized names → verify each `tagId` is visible (else `INVALID_REFERENCE`) → RPC `save_dish` → re-read `DishDTO`.

### 6.4 Templates
| Method & path | Request | Response | Errors |
|---|---|---|---|
| `GET /templates` | — | `TemplateDTO[]` — default first, then `updatedAt` DESC | |
| `POST /templates` | `TemplateSaveBody` | 201 `TemplateDTO` | `TEMPLATE_NAME_TAKEN`, `LIMIT_REACHED` (10), `INVALID_REFERENCE` |
| `GET /templates/:id` | — | `TemplateDTO` | `NOT_FOUND` |
| `PUT /templates/:id` | `TemplateSaveBody` | `TemplateDTO` | same + `NOT_FOUND` |
| `DELETE /templates/:id` | — | 204 | RPC `delete_template`; `NOT_FOUND` |

### 6.5 Plans — create, read, update, delete
| Method & path | Request | Response | Errors |
|---|---|---|---|
| `GET /plans` | — | `PlanSummaryDTO[]` by `updatedAt` DESC | |
| `POST /plans/generate` | `{ timeframe: "day"\|"week"\|"month", startDate, templateId, peopleCount: 1–20, name?: 1–60 }` | 201 `{ plan: PlanDTO, warnings: WarningDTO[] }` | `NO_DISHES_AVAILABLE`, `NOT_FOUND` (template), `LIMIT_REACHED` (100), `VALIDATION_ERROR` |
| `GET /plans/:id` | — | `PlanDTO` | `NOT_FOUND` |
| `PATCH /plans/:id` | `{ name?, peopleCount?, startDate? }` (≥ 1 field) | `PlanDTO` | `NOT_FOUND`. Changing `startDate` only changes dates (slots unchanged). |
| `DELETE /plans/:id` | — | 204 | `NOT_FOUND` |
| `POST /plans/:id/reshuffle` | `{ scope: "all"\|"empty" }` | `{ plan: PlanDTO, warnings: WarningDTO[] }` | `NOT_FOUND` |

**Generate service pipeline:**
1. Validate body; `numDays` from `timeframe` (§3.5).
2. Load template (own) with ordered slots → else `NOT_FOUND`.
3. Load dictionary index (dish ids + tag ids) → 0 dishes → `NO_DISHES_AVAILABLE`. Build `pools`, `allDishIds`.
4. `seed` = random 31-bit int; `rng = mulberry32(seed)`.
5. Build `slotsChrono`, run `assignDishes(mode "all")` (§5.3).
6. Map rows `{ dayIndex, position, tagId, tagName, dishId }` (`tagName` from the tag lookup).
7. `name = body.name ?? autoName(timeframe, startDate)` (§8).
8. RPC `create_meal_plan` → re-read `PlanDTO`; compute `warnings` (§5.4).

### 6.6 Plans — slots
| Method & path | Request | Response | Errors |
|---|---|---|---|
| `PATCH /plans/:id/slots/:slotId` | `{ dishId: uuid \| null }` | `{ slot: SlotDTO }` | `NOT_FOUND` (plan/slot), `INVALID_REFERENCE` (dish not own) — any own dish allowed, not only tag matches; `null` clears the slot |
| `POST /plans/:id/slots/:slotId/reroll` | — | `{ slot: SlotDTO, rerolled: boolean, reason?: "ONLY_ONE_DISH"\|"EMPTY_POOL" }` | `NOT_FOUND` |
| `DELETE /plans/:id/slots/:slotId` | — | 204 | `NOT_FOUND` (positions keep gaps; no renumbering) |
| `POST /plans/:id/days/:dayIndex/slots` | `{ tagId: uuid }` | 201 `{ slot: SlotDTO }` | `NOT_FOUND` (plan or `dayIndex ≥ numDays`), `INVALID_REFERENCE` (tag), `LIMIT_REACHED` (12 per day) |

`SlotDTO` = the slot object inside `PlanDTO.days[].slots[]` plus `dayIndex`.

### 6.7 Groceries
| Method & path | Request | Response | Notes |
|---|---|---|---|
| `GET /plans/:id/grocery` | optional `?people=1..20` (preview; not saved) | `GroceryDTO` | Computed by §7. `peopleCount` = query value or the plan's. `checked` from `checked_grocery_keys`. |
| `PUT /plans/:id/grocery/checked` | `{ keys: string[] }` (≤ 500, each ≤ 120 chars) | `{ keys: string[] }` | Server **intersects** `keys` with the current item keys (prunes stale ones) and replaces `checked_grocery_keys`. |

People count is persisted with `PATCH /plans/:id { peopleCount }`.

### 6.8 Paths that do not exist in v1
No endpoints for AI generation, pantry, conversion, sharing, export, or any "progress"/stats resources.

### 6.9 Health
`GET /api/health` (public) → `{ "ok": true }`. Performs one read of the system tags (anon-readable) so the database stays active; returns `503 { ok:false }` if that read fails.

---

## 7. Grocery aggregation

### 7.1 Inputs
- `slots` — all plan slots in **chronological order**; each `{ dishId | null }`.
- `dishesById` — for every distinct non-null `dishId`: `ingredients: [{ name, quantity, unit }]` (`quantity` is per 1 person).
- `peopleCount` — integer 1–20.
- `checkedKeys` — set of keys.

### 7.2 Algorithm (`aggregateGrocery`)
```
function aggregateGrocery(slots, dishesById, peopleCount, checkedKeys):
  acc = ordered map key → { key, nameNorm, name, unit, baseMilli, isPinch }
  filled = 0; empty = 0; usedDishes = {}

  for slot in slots:                                   # chronological
     if slot.dishId == null or dishesById[slot.dishId] missing: empty += 1; continue
     filled += 1; usedDishes.add(slot.dishId)
     for ing in dishesById[slot.dishId].ingredients:
        nn  = normalize(ing.name)
        key = nn + "|" + ing.unit
        e = acc[key] ?? create { key, nameNorm: nn, name: displayName(ing.name), unit: ing.unit, baseMilli: 0, isPinch: ing.unit == "pinch" }
        if ing.unit == "pinch":
            # NN-06: never accumulate, never scale — presence only
            e.isPinch = true
        else:
            e.baseMilli += round(ing.quantity * 1000)      # exact integer arithmetic

  items = values(acc)
  sort items by nameNorm ASC (collator "en", sensitivity base, numeric true),
                then unit by order [g, ml, pcs, pinch]
  return {
    peopleCount,
    items: items.map(e => ({
       key: e.key, name: e.name, unit: e.unit,
       baseQuantity: e.isPinch ? null : e.baseMilli / 1000,
       quantity:     e.isPinch ? null : (e.baseMilli * peopleCount) / 1000,
       checked: checkedKeys.has(e.key)
    })),
    stats: { itemCount: items.length, dishCount: usedDishes.size, filledSlots: filled, emptySlots: empty }
  }
```
Properties:
- A dish used N times contributes N× its ingredients (each slot occurrence is added).
- The display `name` is the spelling from the **earliest** chronological occurrence (deterministic).
- Same `nameNorm` with different `unit` ⇒ different keys ⇒ separate adjacent rows (NN-05); never converted.
- All arithmetic is integer thousandths; the maximum possible value (99,999,999 milli × 360 slots × 20 people ≈ 7.2e11) is far below 2⁵³.

### 7.3 Client-side instant scaling
The web client holds `baseQuantity` per item. On People change: `quantityMilli = round(baseQuantity × 1000) × people`; display via `formatQuantity`. `pinch` rows never change. Then `PATCH /plans/:id { peopleCount }` in the background.

### 7.4 Copy-list format (unchecked items only)
```
{planName} — groceries for {people} {person|people}

{Name} — {qty} {unit}          # g / ml / pcs
{Name} (pinch)                 # pinch items
```
One line per unchecked item in list order, blank line after the header, `\n` separators. If every item is checked, copy nothing and toast "Everything is checked off".

### 7.5 Worked example (test vector A)
Dishes (per 1 person):
- **A "Paneer wrap":** Paneer 100 g · Tomato 1 pcs · Salt 1 pinch · Olive oil 5 ml
- **B "Tomato soup":** Tomato 150 g · Salt 1 pinch · Water 250 ml

Plan slots (chronological): day 0 → A, day 1 → B, day 2 → A. `peopleCount = 3`.

| Item | Base (1 person) | × 3 people | Row |
|---|---|---|---|
| Olive oil, ml | 5 × 2 = 10 | 30 | `Olive oil — 30 ml` |
| Paneer, g | 100 × 2 = 200 | 600 | `Paneer — 600 g` |
| Salt, pinch | presence | — | `Salt (pinch)` (once) |
| Tomato, g | 150 × 1 = 150 | 450 | `Tomato — 450 g` |
| Tomato, pcs | 1 × 2 = 2 | 6 | `Tomato — 6 pcs` |
| Water, ml | 250 | 750 | `Water — 750 ml` |

Order: Olive oil, Paneer, Salt, Tomato (g), Tomato (pcs), Water. `stats = { itemCount: 6, dishCount: 2, filledSlots: 3, emptySlots: 0 }`.

### 7.6 More vectors
| Case | Input | Expected |
|---|---|---|
| B. Spelling | `"Tomato "` (g 100) and `"tomato"` (g 50), people 1 | one row `Tomato — 150 g` |
| C. Precision | ingredient `0.1 g`, dish used 3×, people 1 → | `0.3 g` (not `0.30000000000000004`); people 3 → `0.9 g` |
| D. Pinch only | `Salt 1 pinch` in 5 dishes, people 4 | exactly one row `Salt (pinch)`; `quantity: null` |
| E. Empty slots | 2 filled + 3 empty slots | empty slots add nothing; `emptySlots: 3` |
| F. Same dish twice a day | one dish, 2 slots same day, `Rice 80 g` | `Rice — 160 g` (people 1) |
| G. Check state | `checkedKeys = {"salt\|pinch"}` | that row `checked: true`; other rows false |
| H. Format | `Rice` 1,250 g after scaling | `Rice — 1,250 g` (en-US) |

---

## 8. Plan naming and dates

```
function autoName(timeframe, startDate):
  d = formatShort(startDate)                 # "1 Dec" (day number + short month, English)
  day   → "Meals for " + d
  week  → "Week of " + d
  month → "30 days from " + d
```
Names are capped at 60 characters. `start_date` defaults on the client to the user's **local** current date (`YYYY-MM-DD`); the server never derives "today". `endDate = startDate + numDays − 1` (generated column). Plan `days[i].date = addDays(startDate, i)`.
