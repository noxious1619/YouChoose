import { z } from "zod";

import { LIMITS } from "@/lib/constants";
import { singleLineNameSchema, uuidSchema } from "@/lib/validation/common";

export const templateSaveSchema = z.object({
  name: singleLineNameSchema(LIMITS.TEMPLATE_NAME_MIN, LIMITS.TEMPLATE_NAME_MAX, "Template name"),
  isDefault: z.boolean().default(false),
  tagIds: z
    .array(uuidSchema)
    .min(LIMITS.SLOTS_PER_TEMPLATE_MIN, "Add at least one meal slot")
    .max(
      LIMITS.SLOTS_PER_TEMPLATE_MAX,
      `Templates can have at most ${LIMITS.SLOTS_PER_TEMPLATE_MAX} slots`,
    ),
});
