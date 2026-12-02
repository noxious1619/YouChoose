import { AppError } from "@/lib/api/errors";
import { ok } from "@/lib/api/response";
import { parseJsonBody, parseUuidParam, withAuth } from "@/lib/api/with-auth";
import { addDaySlot } from "@/lib/services/plans.service";
import { addDaySlotSchema, dayIndexParamSchema } from "@/lib/validation/plan";

export const dynamic = "force-dynamic";

export const POST = withAuth<{ id: string; dayIndex: string }>(
  { route: "POST /api/v1/plans/[id]/days/[dayIndex]/slots" },
  async ({ request, supabase, user }, params) => {
    const planId = parseUuidParam(params.id);
    if (!/^\d+$/.test(params.dayIndex)) {
      throw new AppError("NOT_FOUND", "Plan day not found.");
    }
    const parsedDay = dayIndexParamSchema.safeParse(params.dayIndex);
    if (!parsedDay.success) {
      throw new AppError("NOT_FOUND", "Plan day not found.");
    }

    const body = await parseJsonBody(request, addDaySlotSchema);
    const result = await addDaySlot(supabase, user.id, planId, parsedDay.data, body.tagId);
    return ok(result, 201);
  },
);
