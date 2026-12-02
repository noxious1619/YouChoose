import { ok } from "@/lib/api/response";
import { parseJsonBody, parseUuidParam, withAuth } from "@/lib/api/with-auth";
import { reshufflePlan } from "@/lib/services/plans.service";
import { reshufflePlanSchema } from "@/lib/validation/plan";

export const dynamic = "force-dynamic";

export const POST = withAuth<{ id: string }>(
  { route: "POST /api/v1/plans/[id]/reshuffle" },
  async ({ request, supabase, user }, params) => {
    const planId = parseUuidParam(params.id);
    const body = await parseJsonBody(request, reshufflePlanSchema);
    const result = await reshufflePlan(supabase, user.id, planId, body.scope);
    return ok(result);
  },
);
