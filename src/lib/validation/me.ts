import { z } from "zod";

import { LIMITS } from "@/lib/constants";
import { CONTROL_CHARS_REGEX, optionalNullableTextSchema } from "@/lib/validation/common";

export const updateMeSchema = z.object({
  displayName: optionalNullableTextSchema(LIMITS.DISPLAY_NAME_MAX, "Display name").refine(
    (val) => val === null || !CONTROL_CHARS_REGEX.test(val),
    { message: "Display name contains invalid characters" },
  ),
});

export const deleteAccountSchema = z.object({
  confirm: z.literal("DELETE", {
    error: "Type DELETE to confirm account deletion",
  }),
});
