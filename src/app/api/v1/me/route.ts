import { noContent, ok } from "@/lib/api/response";
import { parseJsonBody, withAuth } from "@/lib/api/with-auth";
import { deleteAccount, getMe, updateDisplayName } from "@/lib/services/account.service";
import { deleteAccountSchema, updateMeSchema } from "@/lib/validation/me";

export const dynamic = "force-dynamic";

export const GET = withAuth({ route: "GET /api/v1/me" }, async ({ supabase, user }) => {
  const me = await getMe(supabase, user);
  return ok(me);
});

export const PATCH = withAuth(
  { route: "PATCH /api/v1/me" },
  async ({ request, supabase, user }) => {
    const body = await parseJsonBody(request, updateMeSchema);
    const me = await updateDisplayName(supabase, user, body.displayName);
    return ok(me);
  },
);

export const DELETE = withAuth({ route: "DELETE /api/v1/me" }, async ({ request, user }) => {
  await parseJsonBody(request, deleteAccountSchema);
  await deleteAccount(user.id);
  return noContent();
});
