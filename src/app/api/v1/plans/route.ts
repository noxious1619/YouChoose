import { ok } from "@/lib/api/response";
import { withAuth } from "@/lib/api/with-auth";
import { listPlans } from "@/lib/services/plans.service";

export const dynamic = "force-dynamic";

export const GET = withAuth({ route: "GET /api/v1/plans" }, async ({ supabase, user }) => {
  const plans = await listPlans(supabase, user.id);
  return ok(plans);
});
