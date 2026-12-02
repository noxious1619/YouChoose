import { noContent, ok } from "@/lib/api/response";
import { parseJsonBody, parseUuidParam, withAuth } from "@/lib/api/with-auth";
import { deletePlan, getPlanById, updatePlan } from "@/lib/services/plans.service";
import { updatePlanSchema } from "@/lib/validation/plan";

export const dynamic = "force-dynamic";

export const GET = withAuth<{ id: string }>(
  { route: "GET /api/v1/plans/[id]" },
  async ({ supabase, user }, params) => {
    const planId = parseUuidParam(params.id);
    const plan = await getPlanById(supabase, user.id, planId);
    return ok(plan);
  },
);

export const PATCH = withAuth<{ id: string }>(
  { route: "PATCH /api/v1/plans/[id]" },
  async ({ request, supabase, user }, params) => {
    const planId = parseUuidParam(params.id);
    const body = await parseJsonBody(request, updatePlanSchema);
    const updated = await updatePlan(supabase, user.id, planId, body);
    return ok(updated);
  },
);

export const DELETE = withAuth<{ id: string }>(
  { route: "DELETE /api/v1/plans/[id]" },
  async ({ supabase, user }, params) => {
    const planId = parseUuidParam(params.id);
    await deletePlan(supabase, user.id, planId);
    return noContent();
  },
);
