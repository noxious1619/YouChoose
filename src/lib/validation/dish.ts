import { z } from "zod";

import { LIMITS, UNIT_ORDER } from "@/lib/constants";
import { parseYouTubeUrl } from "@/lib/domain/youtube";
import {
  optionalNullableTextSchema,
  singleLineNameSchema,
  uuidSchema,
} from "@/lib/validation/common";

export const ingredientUnitSchema = z.enum(UNIT_ORDER);

export const dishIngredientSchema = z
  .object({
    name: singleLineNameSchema(
      LIMITS.INGREDIENT_NAME_MIN,
      LIMITS.INGREDIENT_NAME_MAX,
      "Ingredient name",
    ),
    quantity: z
      .number({ error: "Enter a quantity" })
      .finite("Enter a valid quantity")
      .nullable()
      .optional(),
    unit: ingredientUnitSchema,
  })
  .superRefine((val, ctx) => {
    if (val.unit === "pinch") return;

    if (val.quantity === null || val.quantity === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "Enter a quantity",
      });
      return;
    }
    if (val.quantity < LIMITS.QUANTITY_MIN || val.quantity > LIMITS.QUANTITY_MAX) {
      ctx.addIssue({
        code: "custom",
        path: ["quantity"],
        message: `Quantity must be between ${LIMITS.QUANTITY_MIN} and ${LIMITS.QUANTITY_MAX}`,
      });
      return;
    }

    const scaled = val.quantity * 1000;
    if (Math.abs(Math.round(scaled) - scaled) > 1e-6) {
      ctx.addIssue({
        code: "custom",
        path: ["quantity"],
        message: `Use at most ${LIMITS.QUANTITY_MAX_DECIMALS} decimal places`,
      });
    }
  })
  .transform((val) => ({
    name: val.name,
    // NN-04 / AC-DISH-03: coerce pinch quantity to 1 before storing
    quantity: val.unit === "pinch" ? 1 : Math.round((val.quantity ?? 1) * 1000) / 1000,
    unit: val.unit,
  }));

export const dishSaveSchema = z.object({
  name: singleLineNameSchema(LIMITS.DISH_NAME_MIN, LIMITS.DISH_NAME_MAX, "Dish name"),
  instructions: optionalNullableTextSchema(LIMITS.INSTRUCTIONS_MAX, "Instructions"),
  youtubeUrl: optionalNullableTextSchema(LIMITS.YOUTUBE_URL_MAX, "YouTube URL").refine(
    (val) => val === null || parseYouTubeUrl(val) !== null,
    { message: "That doesn't look like a YouTube link" },
  ),
  tagIds: z
    .array(uuidSchema)
    .max(LIMITS.TAGS_PER_DISH_MAX, `Select at most ${LIMITS.TAGS_PER_DISH_MAX} tags`)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Duplicate tags are not allowed",
    }),
  ingredients: z
    .array(dishIngredientSchema)
    .min(LIMITS.INGREDIENTS_PER_DISH_MIN, "Add at least one ingredient")
    .max(
      LIMITS.INGREDIENTS_PER_DISH_MAX,
      `Add at most ${LIMITS.INGREDIENTS_PER_DISH_MAX} ingredients`,
    ),
});

export const dishQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v !== undefined && v.length > 0 ? v : undefined)),
  tagIds: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((raw) => {
      if (raw === undefined) return undefined;
      const parts = (Array.isArray(raw) ? raw : raw.split(","))
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      return parts.length > 0 ? parts : undefined;
    })
    .pipe(z.array(uuidSchema).optional()),
  tagMatch: z.enum(["any", "all"]).optional().default("any"),
  sort: z.enum(["name", "newest"]).optional().default("name"),
});
