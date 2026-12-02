import { ok } from "@/lib/api/response";
import { parseJsonBody, withAuth } from "@/lib/api/with-auth";
import { generatePlan } from "@/lib/services/plans.service";
import { generatePlanSchema } from "@/lib/validation/plan";

export const dynamic = "force-dynamic";

export const POST = withAuth(
  { route: "POST /api/v1/plans/generate" },
  async ({ request, supabase, user }) => {
    const body = await parseJsonBody(request, generatePlanSchema);
    const result = await generatePlan(supabase, user.id, body);
    return ok(result, 201);
  },
);
