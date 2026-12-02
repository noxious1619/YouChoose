import { ok } from "@/lib/api/response";
import { parseJsonBody, parseQueryParams, withAuth } from "@/lib/api/with-auth";
import { listDishes, saveDish } from "@/lib/services/dishes.service";
import { dishQuerySchema, dishSaveSchema } from "@/lib/validation/dish";

export const dynamic = "force-dynamic";

export const GET = withAuth(
  { route: "GET /api/v1/dishes" },
  async ({ request, supabase, user }) => {
    const query = parseQueryParams(request.nextUrl, dishQuerySchema);
    const results = await listDishes(supabase, user.id, query);
    return ok(results);
  },
);

export const POST = withAuth(
  { route: "POST /api/v1/dishes" },
  async ({ request, supabase, user }) => {
    const body = await parseJsonBody(request, dishSaveSchema);
    const created = await saveDish(supabase, user.id, null, body);
    return ok(created, 201);
  },
);
