import { z } from "zod";

import { LIMITS } from "@/lib/constants";
import { peopleCountSchema } from "@/lib/validation/common";

export const groceryPeopleQuerySchema = z.object({
  people: z.union([z.coerce.number(), z.undefined()]).optional().pipe(peopleCountSchema.optional()),
});

export const groceryCheckedBodySchema = z.object({
  keys: z
    .array(
      z
        .string()
        .trim()
        .min(1, "Grocery key cannot be empty")
        .max(
          LIMITS.CHECKED_KEY_LENGTH_MAX,
          `Grocery key must be at most ${LIMITS.CHECKED_KEY_LENGTH_MAX} characters`,
        ),
    )
    .max(
      LIMITS.CHECKED_KEYS_MAX,
      `At most ${LIMITS.CHECKED_KEYS_MAX} checked grocery items are allowed`,
    ),
});
