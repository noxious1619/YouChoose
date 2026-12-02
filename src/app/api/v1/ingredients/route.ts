import { ok } from "@/lib/api/response";
import { withAuth } from "@/lib/api/with-auth";
import { listIngredients } from "@/lib/services/dishes.service";

export const dynamic = "force-dynamic";

export const GET = withAuth({ route: "GET /api/v1/ingredients" }, async ({ supabase, user }) => {
  const suggestions = await listIngredients(supabase, user.id);
  return ok(suggestions);
});
