import { z } from "zod";

import { LIMITS, TIMEFRAMES } from "@/lib/constants";
import {
  CONTROL_CHARS_REGEX,
  calendarDateSchema,
  optionalNullableTextSchema,
  peopleCountSchema,
  singleLineNameSchema,
  uuidSchema,
} from "@/lib/validation/common";

export const planTimeframeSchema = z.enum(TIMEFRAMES);

export const planNameSchema = singleLineNameSchema(
  LIMITS.PLAN_NAME_MIN,
  LIMITS.PLAN_NAME_MAX,
  "Plan name",
);

export const generatePlanSchema = z.object({
  timeframe: planTimeframeSchema,
  startDate: calendarDateSchema,
  templateId: uuidSchema,
  peopleCount: peopleCountSchema,
  name: optionalNullableTextSchema(LIMITS.PLAN_NAME_MAX, "Plan name").refine(
    (val) => val === null || !CONTROL_CHARS_REGEX.test(val),
    { message: "Plan name contains invalid characters" },
  ),
});

export const updatePlanSchema = z
  .object({
    name: planNameSchema.optional(),
    peopleCount: peopleCountSchema.optional(),
    startDate: calendarDateSchema.optional(),
  })
  .refine(
    (val) => val.name !== undefined || val.peopleCount !== undefined || val.startDate !== undefined,
    { message: "Provide at least one field to update" },
  );

export const reshufflePlanSchema = z.object({
  scope: z.enum(["all", "empty"]),
});

export const updateSlotDishSchema = z.object({
  dishId: uuidSchema.nullable(),
});

export const addDaySlotSchema = z.object({
  tagId: uuidSchema,
});

export const dayIndexParamSchema = z.coerce.number().int().min(0).max(29);
