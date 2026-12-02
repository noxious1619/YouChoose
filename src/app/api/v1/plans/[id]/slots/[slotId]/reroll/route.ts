import { ok } from "@/lib/api/response";
import { parseUuidParam, withAuth } from "@/lib/api/with-auth";
import { rerollPlanSlot } from "@/lib/services/plans.service";

export const dynamic = "force-dynamic";

export const POST = withAuth<{ id: string; slotId: string }>(
  { route: "POST /api/v1/plans/[id]/slots/[slotId]/reroll" },
  async ({ supabase, user }, params) => {
    const planId = parseUuidParam(params.id);
    const slotId = parseUuidParam(params.slotId);
    const result = await rerollPlanSlot(supabase, user.id, planId, slotId);
    return ok(result);
  },
);
