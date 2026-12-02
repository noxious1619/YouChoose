import { ok } from "@/lib/api/response";
import { parseQueryParams, parseUuidParam, withAuth } from "@/lib/api/with-auth";
import { getPlanGrocery } from "@/lib/services/groceries.service";
import { groceryPeopleQuerySchema } from "@/lib/validation/grocery";

export const dynamic = "force-dynamic";

export const GET = withAuth<{ id: string }>(
  { route: "GET /api/v1/plans/[id]/grocery" },
  async ({ request, supabase, user }, params) => {
    const planId = parseUuidParam(params.id);
    const query = parseQueryParams(request.nextUrl, groceryPeopleQuerySchema);
    const grocery = await getPlanGrocery(supabase, user.id, planId, query.people);
    return ok(grocery);
  },
);
