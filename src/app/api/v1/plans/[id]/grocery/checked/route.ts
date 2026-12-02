import { ok } from "@/lib/api/response";
import { parseJsonBody, parseUuidParam, withAuth } from "@/lib/api/with-auth";
import { updateCheckedGroceryKeys } from "@/lib/services/groceries.service";
import { groceryCheckedBodySchema } from "@/lib/validation/grocery";

export const dynamic = "force-dynamic";

export const PUT = withAuth<{ id: string }>(
  { route: "PUT /api/v1/plans/[id]/grocery/checked" },
  async ({ request, supabase, user }, params) => {
    const planId = parseUuidParam(params.id);
    const body = await parseJsonBody(request, groceryCheckedBodySchema);
    const result = await updateCheckedGroceryKeys(supabase, user.id, planId, body.keys);
    return ok(result);
  },
);
