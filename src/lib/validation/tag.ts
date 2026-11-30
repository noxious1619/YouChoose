import { z } from "zod";

import { LIMITS, TAG_COLORS } from "@/lib/constants";
import { singleLineNameSchema } from "@/lib/validation/common";

export const tagColorSchema = z.enum(TAG_COLORS);

export const tagNameSchema = singleLineNameSchema(
  LIMITS.TAG_NAME_MIN,
  LIMITS.TAG_NAME_MAX,
  "Tag name",
);

export const createTagSchema = z.object({
  name: tagNameSchema,
  color: tagColorSchema,
});

export const updateTagSchema = z
  .object({
    name: tagNameSchema.optional(),
    color: tagColorSchema.optional(),
  })
  .refine((val) => val.name !== undefined || val.color !== undefined, {
    message: "Provide at least one field to update",
  });
