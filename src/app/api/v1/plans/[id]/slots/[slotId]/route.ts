import { noContent, ok } from "@/lib/api/response";
import { parseJsonBody, parseUuidParam, withAuth } from "@/lib/api/with-auth";
import { deletePlanSlot, updatePlanSlotDish } from "@/lib/services/plans.service";
import { updateSlotDishSchema } from "@/lib/validation/plan";

export const dynamic = "force-dynamic";

export const PATCH = withAuth<{ id: string; slotId: string }>(
  { route: "PATCH /api/v1/plans/[id]/slots/[slotId]" },
  async ({ request, supabase, user }, params) => {
    const planId = parseUuidParam(params.id);
    const slotId = parseUuidParam(params.slotId);
    const body = await parseJsonBody(request, updateSlotDishSchema);
    const updated = await updatePlanSlotDish(supabase, user.id, planId, slotId, body.dishId);
    return ok(updated);
  },
);

export const DELETE = withAuth<{ id: string; slotId: string }>(
  { route: "DELETE /api/v1/plans/[id]/slots/[slotId]" },
  async ({ supabase, user }, params) => {
    const planId = parseUuidParam(params.id);
    const slotId = parseUuidParam(params.slotId);
    await deletePlanSlot(supabase, user.id, planId, slotId);
    return noContent();
  },
);
