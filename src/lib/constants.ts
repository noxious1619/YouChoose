export const APP_NAME = "YouChoose";

export const UNIT_ORDER = ["g", "ml", "pcs", "pinch"] as const;
export type IngredientUnit = (typeof UNIT_ORDER)[number];

export const TIMEFRAMES = ["day", "week", "month"] as const;
export type PlanTimeframe = (typeof TIMEFRAMES)[number];

export const TIMEFRAME_DAYS: Record<PlanTimeframe, number> = {
  day: 1,
  week: 7,
  month: 30,
};

export const TAG_COLORS = [
  "leaf",
  "sky",
  "tomato",
  "sun",
  "tangerine",
  "grape",
  "bubblegum",
  "teal",
] as const;
export type TagColor = (typeof TAG_COLORS)[number];

// Fixed UUIDs from docs/02 §8 so every environment shares identical system tag identifiers.
export const SYSTEM_TAG_IDS = {
  HEAVY_MEAL: "00000000-0000-4000-8000-000000000001",
  LIGHT_MEAL: "00000000-0000-4000-8000-000000000002",
  HEAVY_SNACK: "00000000-0000-4000-8000-000000000003",
  LIGHT_SNACK: "00000000-0000-4000-8000-000000000004",
  SHAKE: "00000000-0000-4000-8000-000000000005",
  JUICE: "00000000-0000-4000-8000-000000000006",
} as const;

export const LIMITS = {
  DISHES_PER_USER: 500,
  DISH_NAME_MIN: 1,
  DISH_NAME_MAX: 80,
  INGREDIENTS_PER_DISH_MIN: 1,
  INGREDIENTS_PER_DISH_MAX: 40,
  INGREDIENT_NAME_MIN: 1,
  INGREDIENT_NAME_MAX: 60,
  QUANTITY_MIN: 0.001,
  QUANTITY_MAX: 99_999.999,
  QUANTITY_MAX_DECIMALS: 3,
  INSTRUCTIONS_MAX: 8000,
  YOUTUBE_URL_MAX: 200,
  TAGS_PER_DISH_MAX: 8,
  CUSTOM_TAGS_PER_USER_MAX: 30,
  TAG_NAME_MIN: 1,
  TAG_NAME_MAX: 24,
  TEMPLATES_PER_USER_MAX: 10,
  TEMPLATE_NAME_MIN: 1,
  TEMPLATE_NAME_MAX: 40,
  SLOTS_PER_TEMPLATE_MIN: 1,
  SLOTS_PER_TEMPLATE_MAX: 12,
  PLANS_PER_USER_MAX: 100,
  PLAN_NAME_MIN: 1,
  PLAN_NAME_MAX: 60,
  SLOTS_PER_PLAN_DAY_MAX: 12,
  PEOPLE_MIN: 1,
  PEOPLE_MAX: 20,
  DISPLAY_NAME_MAX: 40,
  PASSWORD_MIN: 8,
  CHECKED_KEYS_MAX: 500,
  CHECKED_KEY_LENGTH_MAX: 120,
  PHOTO_RAW_MAX_BYTES: 15 * 1024 * 1024,
  PHOTO_STORED_MAX_BYTES: 2 * 1024 * 1024,
  PHOTO_MAX_EDGE_PX: 1200,
  SIGNED_URL_TTL_SECONDS: 3600,
} as const;
