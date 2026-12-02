import { noContent, ok } from "@/lib/api/response";
import { parseJsonBody, parseUuidParam, withAuth } from "@/lib/api/with-auth";
import { deleteDish, getDishById, saveDish } from "@/lib/services/dishes.service";
import { dishSaveSchema } from "@/lib/validation/dish";

export const dynamic = "force-dynamic";

export const GET = withAuth<{ id: string }>(
  { route: "GET /api/v1/dishes/[id]" },
  async ({ supabase, user }, params) => {
    const dishId = parseUuidParam(params.id);
    const dish = await getDishById(supabase, user.id, dishId);
    return ok(dish);
  },
);

export const PUT = withAuth<{ id: string }>(
  { route: "PUT /api/v1/dishes/[id]" },
  async ({ request, supabase, user }, params) => {
    const dishId = parseUuidParam(params.id);
    const body = await parseJsonBody(request, dishSaveSchema);
    const updated = await saveDish(supabase, user.id, dishId, body);
    return ok(updated);
  },
);

export const DELETE = withAuth<{ id: string }>(
  { route: "DELETE /api/v1/dishes/[id]" },
  async ({ supabase, user }, params) => {
    const dishId = parseUuidParam(params.id);
    await deleteDish(supabase, user.id, dishId);
    return noContent();
  },
);
