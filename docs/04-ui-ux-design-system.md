# 04 — UI/UX Design System

Direction (fixed by the brief): **Duolingo-inspired** — bright, playful, vibrant; chunky rounded cards; crisp type; **tactile, bouncy 3D buttons** with satisfying press states. **No gamification progression** (NN-10). Do not use Duolingo's name, mascot, logo or proprietary typeface; the look is achieved through the tokens below.

Contents: §1 Principles · §2 Color · §3 Type, space, radii, layout · §4 Interaction primitives · §5 Components · §6 Navigation & responsive layout · §7 Screen wireframes · §8 Motion catalog · §9 Microcopy · §10 Accessibility · §11 Token → Tailwind mapping

---

## 1. Principles

1. **Chunky, not noisy.** Thick 2 px borders, hard offset "depth" shadows (no blur), big radii, generous tap targets. Color is bright, but each screen has one dominant action in leaf green.
2. **Everything pressable feels pressable.** Buttons, chips, cards and toggles sink on press and spring back (§4.2).
3. **Mobile is a kitchen, desktop is a desk.** Phone screens favor big targets, single column, bottom nav, sticky actions. Desktop favors density, side navigation, multi-column editors.
4. **Words are UI.** Sentence case, specific verbs ("Save dish", "Generate plan"), same name for an action through the whole flow (button "Save dish" → toast "Dish saved"). Errors say what happened and how to fix it. Empty screens invite the next action. No all-caps labels, no filler.
5. **Playful through polish only.** Color, shape, motion. No XP, streaks, levels, badges, progress rings, celebration screens (NN-10).
6. **Accessible by default.** Dark labels on bright faces (white-on-bright-green fails contrast), visible focus, reduced-motion support (§10).

---

## 2. Color

Light theme only (v1). Each hue has five roles:

| Role | Meaning |
|---|---|
| `tint` | soft background (chips, banners, selected states) |
| `face` | bright fill of buttons and swatches |
| `depth` | the 3D underside of a button/card (offset shadow) |
| `ink` | readable text/icon color **on white or on the tint** (≥ 4.5:1) |
| `on` | text/icon color **on the face** (≥ 4.5:1) |

| Hue | tint | face | depth | ink | on |
|---|---|---|---|---|---|
| **leaf** (primary) | `#E5F8CC` | `#58CC02` | `#58A700` | `#346B00` | `#0F2E00` |
| **sky** (accent, links, focus) | `#DDF4FF` | `#1CB0F6` | `#1899D6` | `#0F6AA6` | `#06283D` |
| **tomato** | `#FFDFE0` | `#FF4B4B` | `#EA2B2B` | `#B3261E` | `#3A0000` |
| **sun** | `#FFF5CC` | `#FFC800` | `#E5B400` | `#7A5C00` | `#3A2B00` |
| **tangerine** | `#FFEBCC` | `#FF9600` | `#E58700` | `#8F4A00` | `#3D1F00` |
| **grape** | `#F3E3FF` | `#CE82FF` | `#A568CC` | `#7A2FB5` | `#2A0F40` |
| **bubblegum** | `#FFE3F5` | `#FF86D0` | `#D96DB0` | `#A8246F` | `#4A0B2D` |
| **teal** | `#D4F7EE` | `#00CD9C` | `#00A87F` | `#00775A` | `#00281F` |

Danger button (destructive confirm): face `#D92F2F`, depth `#A81E1E`, label white (≈ 4.8:1).

Neutrals:

| Token | Hex | Use |
|---|---|---|
| `snow` | `#FFFFFF` | page, cards |
| `polar` | `#F7F7F7` | input fill, tinted sections, skeletons |
| `swan` | `#E5E5E5` | decorative card/chip borders and depth |
| `line-strong` | `#8C8C8C` | **input borders, unchecked checkbox border** (≥ 3:1 on white) |
| `hare` | `#AFAFAF` | disabled labels, decorative only |
| `wolf` | `#6B6B6B` | secondary text (≈ 5.3:1 on white) |
| `eel` | `#3C3C3C` | primary text (≈ 10:1) |
| `backdrop` | `rgba(31,31,31,0.5)` | dialog overlay |

Semantic mapping: success = leaf, info/focus/link = sky, warning = sun, error/destructive = tomato.
Focus ring: **3 px `sky-ink` (`#0F6AA6`) outline, 2 px offset**, on every focusable element.
Disabled button: face `#E5E5E5`, depth `#CFCFCF`, label `hare`.

**System tag colors** (02 §8): Heavy Meal = tomato, Light Meal = leaf, Heavy Snack = tangerine, Light Snack = sun, Shake = grape, Juice = sky. Custom tags choose from all 8 hues.

---

## 3. Typography, spacing, radii, layout

### 3.1 Typeface
**Nunito** (Google Fonts via `next/font`, `display: swap`), weights 600/700/800/900. Fallback `ui-rounded, system-ui, sans-serif`. Body weight is **600** (400 looks thin in this style). Tabular numbers (`font-variant-numeric: tabular-nums`) for quantities.

| Token | Size / line-height | Weight | Use |
|---|---|---|---|
| `display` | 32 / 40 | 900 | auth hero, empty states on desktop |
| `h1` | 28 / 36 (mobile 24 / 32) | 800 | page titles |
| `h2` | 22 / 30 | 800 | section titles, dialog titles |
| `h3` | 18 / 26 | 700 | card titles, day headers |
| `body` | 16 / 24 | 600 | default |
| `small` | 14 / 20 | 600 | helper text, meta |
| `caption` | 12 / 16 | 700 | tag chips, nav labels |
| `button` | 16 / 20 (lg: 18 / 24) | 800 | button labels |

Rules: sentence case everywhere; inputs ≥ 16 px (prevents iOS zoom); line length ≤ 75 characters in long text (instructions); `text-wrap: balance` on headings.

### 3.2 Spacing
4 px base: `1=4, 2=8, 3=12, 4=16, 5=20, 6=24, 8=32, 10=40, 12=48, 16=64`. Page padding: 16 (mobile), 24 (tablet), 32 (desktop). Card padding: 16 mobile, 20 desktop. Stack gaps: 12–16 inside cards, 24 between sections.

### 3.3 Radii
`sm 8` · `md 12` · `input 14` · `lg 16` (buttons) · `xl 20` (cards) · `dialog 24` · `sheet 28` (top corners) · `full` (chips, pills, avatars).

### 3.4 Borders and elevation
- Border: **2 px**. Cards: `2px solid swan` + `0 4px 0 swan` (offset shadow, no blur). No soft/blurred shadows anywhere.
- Z-index: sticky 10 · nav 20 · popover 30 · dialog/sheet 40 · toast 50.

### 3.5 Breakpoints and grids
| Name | Min width | Layout |
|---|---|---|
| base | 0 (design at **360**) | single column, bottom nav, 2-column dish grid |
| `sm` | 480 | roomier padding |
| `md` | 768 | icon-rail navigation, 3-column dish grid, two-column forms |
| `lg` | 1024 | full sidebar (248 px), content max-width 1100 px centered |
| `xl` | 1280 | 4-column dish grid |

Content containers: forms `max-w 720`, lists `max-w 1100`. No horizontal page scroll at any width; wide content scrolls inside its own container.

---

## 4. Interaction primitives

### 4.1 Motion tokens
| Token | Value |
|---|---|
| `--ease-press` | `cubic-bezier(.2, .8, .2, 1)` |
| `--ease-bounce` | `cubic-bezier(.34, 1.56, .64, 1)` (overshoots ~6%) |
| `--dur-instant` | 80 ms (press down) |
| `--dur-fast` | 140 ms |
| `--dur-base` | 200 ms |
| `--dur-slow` | 320 ms |

`prefers-reduced-motion: reduce` → no translate/scale/bounce; state changes become instant color/opacity swaps (≤ 100 ms); spinners remain.

### 4.2 The 3D button (core signature)

Variants and colors (face / depth / label):

| Variant | Face | Depth | Label | Use |
|---|---|---|---|---|
| `primary` | leaf `#58CC02` | `#58A700` | `#0F2E00` | one main action per view (Save dish, Generate plan, Add dish) |
| `accent` | sky `#1CB0F6` | `#1899D6` | `#06283D` | secondary highlight (Copy list, Add meal) |
| `secondary` | snow + 2 px `swan` border | `#CFCFCF` | `sky-ink` | everyday actions (Cancel, Edit) |
| `danger` | `#D92F2F` | `#A81E1E` | white | destructive confirm only |
| `ghost` | transparent, **flat (no 3D)** | — | `sky-ink` | tertiary text actions (Clear filters) |
| `icon` | as secondary, 44 px circle/rounded square | `#CFCFCF` | `eel` | toolbar icons, ⋯ menus |

Sizes: `sm` height 40, depth 3 px · `md` height 48, depth 4 px (default) · `lg` height 56, depth 4 px, label 18. Horizontal padding 20 (sm 16, lg 28). Radius 16 (`icon` 14). Minimum touch target 44×44 (sm buttons get invisible 4 px hit padding).

State table (apply to every 3D variant; `D` = the size's depth):

| State | Transform | Box-shadow | Other |
|---|---|---|---|
| Rest | `translateY(0)` | `0 D 0 depth` | — |
| Hover (fine pointer only) | `translateY(-1px)` | `0 D+1 0 depth` | `brightness(1.04)` |
| **Pressed** (`:active`, `aria-pressed` momentary) | `translateY(D)` | `0 0 0 depth` (button appears to sink flush) | transition `--dur-instant` `--ease-press` |
| **Release** | spring back to rest | — | transition 220 ms `--ease-bounce` (slight overshoot) |
| Focus-visible | unchanged | unchanged | 3 px `sky-ink` outline, 2 px offset |
| Disabled | none | `0 D 0 #CFCFCF` (static) | face `#E5E5E5`, label `hare`, `cursor: not-allowed`, no press movement |
| Loading | none | rest | label replaced by 20 px spinner (width preserved), `aria-busy="true"`, clicks ignored |

Layout rule: the depth shadow does not take layout space, so every 3D button has `margin-bottom: D` (or its container has `padding-bottom: D`) to prevent overlap with the next element. Pressing never shifts surrounding layout.

Full-width: on mobile, form action buttons are `w-full`; primary above secondary when stacked.

### 4.3 Cards
- **Default:** snow fill, `2px solid swan`, `0 4px 0 swan`, radius 20, padding 16/20.
- **Pressable** (dish card, plan card, template card): hover → border `line-strong` lightened to `#CFCFCF`; pressed → `translateY(2px)` and shadow `0 2px 0 swan` (80 ms, bounce release).
- **Tinted:** `polar` fill, no depth shadow (sections inside pages).
- **Callout/banner:** hue `tint` fill, 2 px border in hue `face`, icon in hue `ink`, text `eel`.

### 4.4 Chips
- **Tag chip (display):** height 24, radius full, hue `tint` fill, hue `ink` label (`caption`), no border. Used on cards/detail.
- **Filter/select chip (interactive):** height 36 (hit area 44), radius full, padding 0 14, `body` 700.
  - Unselected: snow fill, `2px swan` border, `0 2px 0 swan`, label `eel`.
  - Selected: hue `tint` fill, `2px` hue `face` border, `0 2px 0` hue `depth`, label hue `ink`, leading check icon (16 px).
  - Pressed: `translateY(2px)`, shadow 0; toggle plays "pop" (scale .96 → 1.04 → 1, 160 ms).
- Wrap on desktop; horizontally scrollable single row on mobile (scroll snap, edge fade, no visible scrollbar).

### 4.5 Inputs
- Height 48 (textarea min 120), radius 14, fill `polar`, border `2px line-strong`, text `eel`, placeholder `wolf`, font 16.
- Focus: border `sky-ink`, plus `0 0 0 3px sky-tint` ring. Error: border `tomato-ink`, message below (icon + `small` text in `tomato-ink`), `aria-invalid`, `aria-describedby`.
- Label above field: `small` 700 `eel`. Helper text: `small` `wolf`. Counter (instructions): `caption` `wolf`, turns `tomato-ink` over limit.
- Search input: leading search icon, trailing clear button (icon, 44 px hit area), radius full.
- Date input: native `<input type="date">` styled to match.
- Combobox (ingredient name): popover list under the field, items 44 px, matched prefix bold, max 8 items, keyboard ↑/↓/Enter/Esc, `role="combobox"` + `listbox`.

### 4.6 Segmented control and People toggle
- Container: radius 16, `polar` fill, `2px swan` border, padding 4. Options equal width, min 56×48, `body` 800.
- Selected option: leaf face + `0 3px 0 leaf-depth` + `on` label; thumb slides between options (200 ms `--ease-bounce`). Unselected: transparent, label `eel`.
- **People toggle** = segmented control with `1 · 2 · 3 · 4+`. Choosing `4+` reveals a stepper row beneath: `[−]  4  [+]` (icon buttons, value `h2`, range 4–20, "people" suffix label). The stepper's value is the people count while `4+` is active; choosing `1/2/3` hides it. When opening a plan with `peopleCount ≥ 4`, `4+` is selected and the stepper shows the count.
- Same component (`PeopleToggle`) is used on: New plan, Groceries tab, Dish detail (servings preview).
- Timeframe selector (Day · Week · Month) and unit selector (`g ml pcs pinch`) reuse the segmented control (unit selector uses `sm` height 40, tighter).

### 4.7 Checkbox
28 × 28 box, radius 8, `2px line-strong` border; checked: leaf face, `0 2px 0 leaf-depth`, check icon in `on` color; check animates (scale .85 → 1.1 → 1, 140 ms). The entire row is the hit area (min height 56). Label gets `line-through` + `wolf` color when checked.

### 4.8 Overlays
- **Dialog:** centered, max-width 480, radius 24, card styling, title `h2`, body `body`, footer actions right-aligned (≥ md) or stacked full-width (mobile; primary first). Backdrop `backdrop`. Enter: scale .96 → 1 + fade, 160 ms. Focus trap, `Esc` closes, focus returns to trigger.
- **Bottom sheet** (mobile for pickers/menus): slides up from the bottom, top radius 28, grab-handle graphic (decorative), `max-height: 90dvh`, content scrolls, bottom safe-area padding. On ≥ md the same content renders as a dialog.
- **Menu/popover:** Radix DropdownMenu/Popover; card styling, items 44 px high, icon + label, destructive item in `tomato-ink`.
- **Toast** (sonner): card styling with 24 px hue icon; success = leaf, error = tomato, info = sky. Bottom-center above the bottom nav on mobile (offset 80 px), top-right on desktop. 4 s (errors 6 s). Errors never auto-hide while hovered.
- **Skeleton:** `polar` blocks with the final shape/radius; 1.4 s shimmer (static under reduced motion).
- **Empty state:** centered: 96 px rounded-square icon tile (hue `tint` fill, lucide icon 40 px in hue `ink`), title `h2`, body `body` in `wolf` (≤ 2 lines), one primary button. No illustrations or mascots.
- **Icons:** `lucide-react`, 24 px, stroke width 2.25, round caps/joins.

---

## 5. Components

Primitives in `src/components/ui/`; feature components in `src/components/features/<area>/`.

### 5.0 Primitive inventory
`Button`, `IconButton`, `Card`, `TagChip`, `FilterChip`, `Input`, `Textarea`, `SearchInput`, `Combobox`, `SegmentedControl`, `PeopleToggle`, `Stepper`, `Checkbox`, `Switch`, `ColorSwatchPicker`, `Dialog`, `Sheet`, `Menu`, `Tabs`, `Toaster`, `Skeleton`, `EmptyState`, `Banner`, `Spinner`, `DishImage`, `YouTubeFacade`.

### 5.1 `AppShell`
Wraps `(app)` routes: sidebar/rail/bottom-nav (§6), content area with `PageHeader`, safe-area handling (`env(safe-area-inset-*)`), and a skip-to-content link.

### 5.2 `PageHeader`
Title (`h1`), optional subtitle/count, right-aligned actions slot. Mobile: compact sticky bar (56 px + safe-area top) with back arrow on detail screens and a single icon/primary action.

### 5.3 `DishCard`
```
DishCard (pressable Card → /dishes/[id])
├─ DishImage (4:3, rounded top, lazy)
├─ Title (h3, 2-line clamp)
├─ TagChip × ≤ 2, "+N" overflow chip
└─ MatchHint ("Has Paneer cubes", small, wolf) — only when !nameMatchedAll
```

### 5.4 `TagFilterBar`
`FilterChip` per tag (system then custom), "Match: Any | All" segmented control (small) shown when ≥ 2 selected, "Clear filters" ghost button when any filter/query is active.

### 5.5 `IngredientRow` (dish form)
```
IngredientRow
├─ Combobox(name)            "Ingredient"
├─ Input(quantity)           "Qty" decimal keypad (inputmode="decimal"); hidden for pinch
├─ SegmentedControl(unit)    g | ml | pcs | pinch
└─ IconButton(remove)
```
Desktop: single row (name flex-1, qty 110 px, unit 220 px, remove). Mobile: name full width; second line = qty + unit + remove. Pinch rows show a muted text "a pinch" in place of the quantity input.

### 5.6 `DayCard` / `SlotRow` (plan schedule)
```
DayCard
├─ DayHeader  ("Mon 1 Dec" h3 + "Day 1" caption, ⋯ none)
├─ SlotRow × n
│  ├─ TagChip (slot tag; muted style if tag deleted)
│  ├─ DishImage (48 px) + Title (body 700)        — or EmptySlotButton "Choose a dish"
│  └─ IconButton ⋯ → Menu: Swap dish · Reroll (Pick for me) · View recipe · Remove meal
└─ AddMealButton (accent, sm) → tag menu
```
Desktop (≥ lg): each day is a **row card**: date block on the left (120 px), slot tiles flowing to the right in a responsive grid (min tile 220 px). Month plans group day rows under sticky week headers ("Days 1–7"). Mobile: a horizontally scrollable **DateStrip** (chips: weekday letter over date number, 56 px wide, selected = leaf) controls which single `DayCard` is shown below.

### 5.7 `PlanCard`
Pressable card: name (`h3`), timeframe pill (sun/sky/grape tint for day/week/month), date range, people, planned/empty counts, ⋯ menu.

### 5.8 `GroceryRow`
`[Checkbox] Name ............ 450 g` (quantity right-aligned, tabular numbers, `body` 700). Pinch row: `[Checkbox] Salt (pinch)`. Min height 56; checked rows move to the **Got it (n)** section.

### 5.9 `DishImage` and the placeholder
- Renders `<img loading="lazy" decoding="async">`, `object-fit: cover`, aspect 4:3 (48 px square variant for slot rows), radius inherited from the card.
- **No photo → placeholder tile:** background = hue `tint`, icon = lucide `Soup` 40 px (24 px in the 48 px variant) in the hue's `ink`. Hue is deterministic: `hues[hash(dish.id) mod 6]` where `hues = [leaf, sky, sun, tangerine, grape, bubblegum]` and `hash` = sum of char codes. Same dish → same color everywhere.
- Image load error → invalidate dish queries once, then show the placeholder.

### 5.10 `YouTubeFacade`
16:9 thumbnail (`i.ytimg.com`) with a centered 64 px leaf play button; tap swaps in `<iframe>` (`youtube-nocookie.com/embed/{id}?autoplay=1`, `allow="autoplay; encrypted-media"`, `referrerpolicy="strict-origin-when-cross-origin"`, `title` set). Below: ghost link "Open on YouTube" (new tab, `rel="noopener noreferrer"`).

---

## 6. Navigation and responsive layout

### 6.1 Nav destinations
| Label | Icon (lucide) | Route | In bottom nav? |
|---|---|---|---|
| Dishes | `UtensilsCrossed` | `/dishes` | yes |
| Plans | `CalendarDays` | `/plans` | yes |
| Groceries | `ShoppingBasket` | `/groceries` | yes |
| Templates | `LayoutTemplate` | `/templates` | via More |
| Tags | `Tags` | `/tags` | via More |
| Settings | `Settings` | `/settings` | via More |

Active state: path prefix match (`/plans/…` highlights Plans; `/plans/[id]/groceries` highlights Groceries? **No** — it stays on Plans; the top-level Groceries item is only a shortcut).

### 6.2 Behavior by width
| Width | Navigation | Content |
|---|---|---|
| < 768 | **Bottom nav** (64 px + safe-area): Dishes · Plans · Groceries · More. Active = leaf-tint pill behind icon, label `leaf-ink`; inactive `wolf`. More opens a bottom sheet: Templates · Tags · Settings · Sign out. Floating action button (56 px leaf `icon`, 3D) on Dishes and Plans lists, bottom-right, 16 px above the nav. | Single column, sticky top bar, forms with a sticky bottom action bar (primary + secondary) above the nav/safe-area. |
| 768 – 1023 | **Icon rail** 88 px: icon + `caption` label stacked, same active style. User menu at bottom. | Two-column forms; 3-column dish grid. |
| ≥ 1024 | **Sidebar** 248 px: wordmark (lucide `Soup` in a leaf tile + `APP_NAME` in 900 weight), nav items 48 px (active: leaf-tint fill + `2px leaf face` border + `leaf-ink` label), user chip at the bottom (opens Menu: Settings, Sign out). | Content max-width 1100, centered; day-row schedule; side-by-side form columns. |

---

## 7. Screen wireframes and component hierarchy

Legend: `[ ]` button · `( )` chip · `{ }` input · `▣` selected · `│ ─ ┌ ┐ └ ┘` boxes.

### 7.1 Auth (`/login`, `/signup`) — all widths
```
┌────────────────────────────┐
│        [Soup tile]         │
│        YouChoose           │   display, leaf-ink
│  Plan meals. Shop once.    │   body, wolf
│                            │
│  Email     {            } │
│  Password  {          👁 } │
│  [        Log in        ] │   primary lg, full width
│  ─────────  or  ─────────  │
│  [ Continue with Google ]  │   secondary lg
│  New here? Create account  │   ghost link
│  Forgot your password?     │
└────────────────────────────┘
```
Centered card (max-w 420) on `polar` page background; on mobile the card is edge-to-edge with padding. Hierarchy: `AuthLayout > Card > Form > (Input, Button, Divider, GoogleButton, Links)`.

### 7.2 Dishes (`/dishes`)
Mobile (360):
```
┌──────────────────────────────┐
│ Your dishes                  │  sticky top bar
├──────────────────────────────┤
│ {🔍 Search dishes or ingred ✕}│
│ (Heavy Meal)(Light Meal)(Shak→│  scroll row
│ 12 dishes              A–Z ▾ │
│ ┌──────────┐  ┌──────────┐   │
│ │  photo   │  │  photo   │   │
│ │ Paneer.. │  │ Palak..  │   │
│ │ (Heavy)  │  │ (Heavy)  │   │
│ │Has Paneer│  │          │   │
│ └──────────┘  └──────────┘   │
│                         (＋)  │  FAB
├──────────────────────────────┤
│ Dishes  Plans  Groceries More│
└──────────────────────────────┘
```
Desktop (≥ 1024):
```
┌──────────┬────────────────────────────────────────────────────┐
│ YouChoose│ Your dishes · 12                      [ ＋ Add dish ]│
│          │ {🔍 Search dishes or ingredients            ✕}[A–Z▾]│
│ ▣ Dishes │ (Heavy Meal)(Light Meal)(Shake)(Juice)…  Match: Any│
│ Plans    │ ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐            │
│ Groceries│ │ photo │ │ photo │ │ photo │ │ photo │            │
│ Templates│ │ Name  │ │ Name  │ │ Name  │ │ Name  │            │
│ Tags     │ │ chips │ │ chips │ │ chips │ │ chips │            │
│ Settings │ └───────┘ └───────┘ └───────┘ └───────┘            │
│ you@x.com│                                                    │
└──────────┴────────────────────────────────────────────────────┘
```
Hierarchy: `DishesPage > PageHeader(AddDishButton) > SearchInput + SortSelect > TagFilterBar > ResultMeta > DishGrid > DishCard*` plus `EmptyState` / `NoResults`.

### 7.3 Dish detail (`/dishes/[id]`)
```
┌──────────────────────────────┐
│ ← Palak paneer          ⋯    │  ⋯ = Edit, Delete
│ ┌──────────────────────────┐ │
│ │        photo 4:3         │ │
│ └──────────────────────────┘ │
│ (Heavy Meal)(Light Meal)     │
│ Servings  ▣1  2  3  4+       │  view-only
│ Ingredients · Per person     │  h2 + caption
│  Spinach ............ 150 g  │
│  Paneer ............. 100 g  │
│  Salt ............ a pinch   │
│ Instructions                 │
│  Blanch spinach…             │
│ Video                        │
│ ┌──────────────────────────┐ │
│ │ thumbnail  ▶             │ │
│ └──────────────────────────┘ │
│  Open on YouTube             │
└──────────────────────────────┘
```
Desktop: two columns — left (photo, tags, video), right (servings, ingredients, instructions); actions Edit (secondary) + Delete (ghost tomato-ink) in the header.

### 7.4 Dish form (`/dishes/new`, `/dishes/[id]/edit`)
Mobile (single column, sticky bottom bar):
```
┌──────────────────────────────┐
│ ✕  New dish                  │
│ ┌──────────────────────────┐ │
│ │   📷 Add a photo         │ │  tap area 4:3 (Replace / Remove once set)
│ └──────────────────────────┘ │
│ Name        {              } │
│ Tags        (Heavy)(Light)(＋New tag)│
│ Ingredients                  │
│ {Ingredient            }     │
│ {Qty }  [g|ml|pcs|pinch] ✕   │
│ [ ＋ Add ingredient ]        │
│ Instructions {            }  │
│ YouTube link {            }  │
├──────────────────────────────┤
│ [Cancel]      [ Save dish ]  │  sticky
└──────────────────────────────┘
```
Desktop: two columns inside `max-w 1000` — left: photo, name, tags, YouTube; right: ingredients table, instructions. Action bar at the bottom of the form (not sticky).
Hierarchy: `DishForm > PhotoPicker + NameField + TagPicker(NewTagDialog) + IngredientList(IngredientRow*) + InstructionsField + YouTubeField + FormActions`.

### 7.5 Plans list (`/plans`)
```
┌──────────────────────────────┐
│ Your plans        [＋ New plan]│
│ ┌──────────────────────────┐ │
│ │ Week of 1 Dec     (Week) │ │
│ │ 1 Dec – 7 Dec · 2 people │ │
│ │ 24 planned · 3 empty   ⋯ │ │
│ └──────────────────────────┘ │
└──────────────────────────────┘
```
Hierarchy: `PlansPage > PageHeader > PlanCard* | EmptyState`.

### 7.6 New plan (`/plans/new`)
```
┌──────────────────────────────┐
│ ← New plan                   │
│ How long?                    │
│ [ Day | ▣Week | Month ]      │
│   7 days                     │
│ Start date  {2026-12-01}     │
│ Template    {Standard day ▾} │
│  (Light Meal)  8 dishes      │
│  (Heavy Meal)  5 dishes      │
│  (Light Snack) 0 dishes ⚠    │
│  ⚠ No dishes with this tag — │
│    these meals stay empty.   │
│ People      [1|▣2|3|4+]      │
│ Plan name (optional) {Week…} │
│ [      Generate plan       ] │
└──────────────────────────────┘
```
Hierarchy: `NewPlanForm > TimeframeSegmented + DateField + TemplateSelect + SlotPreview(PoolRow*) + PeopleToggle + NameField + GenerateButton`.

### 7.7 Plan detail (`/plans/[id]`)
Mobile:
```
┌──────────────────────────────┐
│ ← Week of 1 Dec         ⋯    │
│ 1–7 Dec · 2 people  (Week)   │
│ [ ▣Schedule | Groceries ]    │
│ ⚠ 3 meals are empty.         │
│   No dishes have the tag     │
│   Shake.  [Fill empty slots] │
│ (M1)(T2)(W3)(T4)(F5)(S6)(S7) │  DateStrip
│ Mon 1 Dec · Day 1            │
│ ┌──────────────────────────┐ │
│ │(Light) [img] Veg poha  ⋯ │ │
│ │(Heavy) [img] Dal rice  ⋯ │ │
│ │(Snack) Empty — choose  ⋯ │ │
│ └──────────────────────────┘ │
│ [ ＋ Add meal ]              │
└──────────────────────────────┘
```
Desktop (≥ lg):
```
┌──────────┬──────────────────────────────────────────────────────┐
│ sidebar  │ Week of 1 Dec  (Week)  1–7 Dec · 2 people        [⋯] │
│          │ Schedule | Groceries                                 │
│          │ ⚠ 3 meals are empty …                [Fill empty]    │
│          │ Days 1–7                                             │
│          │ ┌────────┬─────────────────────────────────────────┐ │
│          │ │Mon 1   │ [Light|Veg poha ⋯] [Heavy|Dal rice ⋯]   │ │
│          │ │Day 1   │ [Snack|Empty ⋯]    [＋ Add meal]         │ │
│          │ ├────────┼─────────────────────────────────────────┤ │
│          │ │Tue 2 … │ …                                       │ │
└──────────┴──────────────────────────────────────────────────────┘
```
Swap picker (dialog ≥ md / sheet < md):
```
┌ Swap dish for Light Meal ────┐
│ {🔍 Search dishes…        }  │
│ (▣Light Meal)(Heavy Meal)…   │
│ Show all dishes   ( switch ) │
│ [img] Veg poha               │
│ [img] Oats bowl              │
│ [img] Upma                   │
│ [Cancel]                     │
└──────────────────────────────┘
```
Hierarchy: `PlanPage > PlanHeader(Menu) > Tabs > (ScheduleTab | GroceriesTab)`; `ScheduleTab > EmptySlotsBanner > (DayRows ≥lg | DateStrip + DayCard <lg) > SlotRow*`; dialogs: `SwapDishDialog`, `ReshuffleDialog`, `RenamePlanDialog`, `StartDateDialog`, `DeletePlanDialog`, `AddMealMenu`.

### 7.8 Groceries (`/plans/[id]/groceries`)
```
┌──────────────────────────────┐
│ ← Week of 1 Dec         ⋯    │
│ [ Schedule | ▣Groceries ]    │
│ ┌──────────────────────────┐ │
│ │ People   [1|2|▣3|4+]     │ │  sticky card
│ │ 6 items for 3 people     │ │
│ └──────────────────────────┘ │
│ [☐] Olive oil ......  30 ml  │
│ [☐] Paneer ........  600 g   │
│ [☐] Salt (pinch)             │
│ [☐] Tomato ........  450 g   │
│ [☐] Tomato ........  6 pcs   │
│ Got it (1)                   │
│ [☑] Water .........  750 ml  │
│ [Copy list]  Uncheck all     │
│ Totals only. YouChoose       │
│ doesn't track what you       │
│ already have.                │
└──────────────────────────────┘
```
Desktop: list in a centered card (max-w 720); People card on top; actions to the right of the summary line.
Hierarchy: `GroceriesTab > PeopleCard(PeopleToggle) > ActionRow(CopyButton, UncheckAll) > GroceryList(GroceryRow*) > GotItSection > FooterNote`.

### 7.9 Templates and editor
```
Templates                           [＋ New template]
┌──────────────────────────────────────┐
│ Standard day            (Default)  ⋯ │
│ (Light Meal)(Heavy Meal)(Light Snack)│
│ (Heavy Meal)                         │
└──────────────────────────────────────┘

Template editor
Name {Standard day}
Your day (4 meals: 2 Heavy Meal, 1 Light Meal, 1 Light Snack)
 1 (Light Meal)   [↑][↓][✕]
 2 (Heavy Meal)   [↑][↓][✕]
 3 (Light Snack)  [↑][↓][✕]
Add a meal: (Heavy Meal)(Light Meal)(Heavy Snack)(Light Snack)(Shake)(Juice)(…custom)
Use as my default ( switch )
[Cancel] [Save template]
```
(Numbers 1–3 here are real slot order, so numbering is appropriate.)

### 7.10 Tags, Settings
```
Tags                                 [＋ New tag]
Built-in
 ● Heavy Meal   🔒  12 dishes
 ● Light Meal   🔒   8 dishes
Your tags
 ● Breakfast        4 dishes   [Edit] [Delete]

Settings
 Display name {          } [Save]
 Email        you@example.com
 [ Send password reset email ]
 [ Sign out ]
 Danger zone
 [ Delete account ]  → dialog: type DELETE
```

---

## 8. Motion and micro-interactions catalog

| Interaction | Behavior | Timing |
|---|---|---|
| 3D button press | sink `D` px, spring back with overshoot (§4.2) | 80 ms down, 220 ms up |
| Chip toggle | pop scale .96 → 1.04 → 1; selected styling cross-fades | 160 ms |
| Segmented/People thumb | slides to the new option with bounce | 200 ms |
| Card press | `translateY(2px)` + shadow shrink | 80 ms / 180 ms |
| Checkbox | scale .85 → 1.1 → 1; row text strike-through fades | 140 ms |
| Grocery row → "Got it" | row collapses (height → 0) then reappears in the Got it section with fade-in | 200 ms + 200 ms |
| Reroll | rotate icon 360° while pending; new dish fades in (opacity 0 → 1) | 400 ms |
| Swap/dish change | thumbnail + name cross-fade | 160 ms |
| Dialog / sheet | scale .96 → 1 + fade / slide up | 160 ms / 240 ms |
| Toast | slide + fade in | 200 ms |
| Page load | **none** (no decorative entrance animations); skeletons only | — |
| Quantity change (People) | numbers update instantly; changed rows flash `leaf-tint` background once | 400 ms |

Reduced motion: remove all transforms/rotations; keep ≤ 100 ms opacity/color changes. Never animate layout on scroll. No confetti, no celebratory sounds, no achievement animations (NN-10).

---

## 9. Microcopy

Voice: plain, friendly, specific. Sentence case. Errors state the problem and the fix; they do not apologize. The same verb is used for the button, the confirmation dialog and the toast.

### 9.1 Primary actions
| Context | Button | Success toast |
|---|---|---|
| Dish form | Save dish | Dish saved |
| Delete dish | Delete dish (confirm) / Keep dish | Dish deleted |
| Generate | Generate plan | Plan ready |
| Reshuffle | Reshuffle | Dishes reshuffled · Empty meals filled (for "empty") |
| Add meal | Add meal | Meal added |
| Remove meal | Remove meal | Meal removed |
| Template form | Save template | Template saved |
| Tag dialog | Save tag | Tag saved |
| Copy list | Copy list | List copied |
| Settings | Save name | Name saved |
| Delete account | Delete my account | — (redirect to login) |

### 9.2 Empty states
| Screen | Title | Body | Button |
|---|---|---|---|
| Dishes (none) | Add your first dish | Save a few dishes and YouChoose can plan your meals. | Add dish |
| Dishes (no matches) | No dishes match | Try a different word or remove a tag filter. | Clear filters |
| Plans (none, has dishes) | Plan your first week | Pick a template and YouChoose fills each day for you. | New plan |
| Plans (none, no dishes) | Add a few dishes first | Plans are built from your dishes. | Add dish |
| Templates (none) | Create a daily template | Say how many meals you eat each day and which tag each one uses. | New template |
| Groceries (no dishes in plan) | Nothing to buy yet | Pick dishes for your meals first. | Back to schedule |
| Swap picker (no dishes for tag) | No dishes with this tag | Turn on "Show all dishes" to pick any dish. | — |
| Empty slot | Empty — choose a dish | — | (slot is the button) |

### 9.3 Banners and helper text
- Plan banner: "{n} meals are empty. No dishes have the tag {Tag}." (multiple tags: "…have the tags {A} and {B}." Slots empty for other reasons, e.g. deleted dish: "{n} meals are empty.")
- Single-dish warning: "Only one dish has the tag {Tag}, so it repeats."
- Dish form tag hint: "Add a tag so this dish can be picked for meal plans."
- Ingredient duplicate: "{Name} ({unit}) appears twice. They'll be added together."
- Groceries footer: "Totals only. YouChoose doesn't track what you already have."
- Dish detail label: "Per person" / "For {n} people".
- New plan, empty pool: "No dishes with this tag. These meals will stay empty."

### 9.4 Dialogs
| Dialog | Title | Body | Buttons |
|---|---|---|---|
| Delete dish | Delete {name}? | "It's used in {n} planned meals. Those meals will become empty." (omit when 0) | Keep dish · Delete dish |
| Delete plan | Delete {plan name}? | This removes the plan and its grocery list. | Keep plan · Delete plan |
| Delete template | Delete {name}? | Plans you've already made won't change. | Keep template · Delete template |
| Delete tag | Delete {tag}? | "It'll be removed from {n} dishes." | Keep tag · Delete tag |
| Tag in use | Can't delete {tag} yet | Remove it from these templates first: {names}. | Got it |
| Reshuffle | Reshuffle dishes | Radio: "Replace all dishes" (helper: "Meals you changed by hand will be replaced.") / "Fill empty slots only" | Cancel · Reshuffle |
| Discard changes | Discard changes? | You have unsaved edits. | Keep editing · Discard |
| Delete account | Delete your account? | This permanently removes your dishes, plans, photos and templates. Type DELETE to confirm. | Cancel · Delete my account |

### 9.5 Errors
| Situation | Message |
|---|---|
| Generic load failure | Couldn't load this. Check your connection and try again. + "Try again" |
| Generic save failure | Couldn't save. Your changes are still here — try again. |
| Network offline | You're offline. Reconnect to keep going. |
| 404 resource | We can't find that {dish/plan}. + "Back to {Dishes/Plans}" |
| Tag name taken | You already have a tag named "{name}". |
| Limit reached | You've reached the limit of {max} {things}. Delete one to add another. |
| Photo too big/format | That photo can't be used. Choose a JPEG, PNG or WebP image. |
| Photo upload failed after save | Dish saved, but the photo didn't upload. Try adding it again. |
| Bad YouTube link | Use a youtube.com or youtu.be link. |
| Invalid credentials | Email or password is incorrect. |
| Email not confirmed | Confirm your email first. We can send the link again. |
| Weak password | Use at least 8 characters. |
| Required field | Enter a {field}. |
| Quantity invalid | Enter an amount greater than 0. |

---

## 10. Accessibility checklist (enforced in phase gates)

- [ ] Every color pairing used for text meets ≥ 4.5:1 (≥ 3:1 for large text ≥ 24 px or ≥ 18.66 px bold, and for borders of inputs/checkboxes). Use the `ink`/`on` roles in §2; never white on a bright face, never `hare` for meaningful text.
- [ ] Focus ring (§2) visible on every interactive element, never removed; logical tab order; skip link.
- [ ] All icon-only buttons have `aria-label`; decorative icons `aria-hidden`.
- [ ] Segmented controls are `role="radiogroup"` with `role="radio"` options (arrow-key navigation); toggles use `aria-pressed`/`aria-checked`.
- [ ] Dialogs/sheets: `role="dialog"`, labelled, focus trapped, `Esc` closes, focus restored.
- [ ] Form errors linked via `aria-describedby`, announced in an `aria-live="polite"` region; inline errors appear next to the field.
- [ ] Toasts use `role="status"` (errors `role="alert"`).
- [ ] Touch targets ≥ 44 × 44 px; spacing ≥ 8 px between adjacent targets.
- [ ] `prefers-reduced-motion` respected (§4.1, §8).
- [ ] Images have `alt` (dish name) in cards; decorative placeholders `aria-hidden`.
- [ ] Layout works at 200% zoom and with 360 px width; no information conveyed by color alone (selected chips also show a check icon; checked rows also strike through).
- [ ] Language set (`<html lang="en">`); page titles per route.

---

## 11. Token → Tailwind v4 mapping

Define tokens in `src/app/globals.css` under `@theme`. Components use utilities only (no raw hex).

| Token group | CSS variables (names to define) | Example utilities |
|---|---|---|
| Hue roles | `--color-{hue}-tint`, `-face`, `-depth`, `-ink`, `-on` for `leaf, sky, tomato, sun, tangerine, grape, bubblegum, teal`; `--color-danger-face`, `--color-danger-depth` | `bg-leaf-face`, `text-leaf-ink`, `border-sky-face` |
| Neutrals | `--color-snow, polar, swan, line-strong, hare, wolf, eel, backdrop` | `bg-polar`, `text-eel`, `border-line-strong` |
| Fonts | `--font-sans` (Nunito + fallbacks) | `font-sans` |
| Type scale | `--text-display, h1, h2, h3, body, small, caption` (with line-height + weight companions) | `text-h2` |
| Radii | `--radius-sm 8px, md 12px, input 14px, lg 16px, xl 20px, dialog 24px, sheet 28px` | `rounded-xl` |
| Depth shadows | `--shadow-depth-{hue}` (`0 4px 0 <depth>`), `--shadow-depth-{hue}-sm` (3 px), `--shadow-chip-*` (2 px), `--shadow-card` (`0 4px 0 swan`) | `shadow-depth-leaf` |
| Motion | `--ease-press`, `--ease-bounce`, `--duration-instant/fast/base/slow` | `ease-bounce duration-fast` |
| Breakpoints | `--breakpoint-sm 480px, md 768px, lg 1024px, xl 1280px` | `md:grid-cols-3` |

The `Button`, `Card`, `FilterChip`, `SegmentedControl` and `Checkbox` components are the only places that compose depth shadows and press transforms; feature code never re-implements them.
