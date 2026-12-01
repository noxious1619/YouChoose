import { ok } from "@/lib/api/response";
import { parseJsonBody, withAuth } from "@/lib/api/with-auth";
import { createTag, listTags } from "@/lib/services/tags.service";
import { createTagSchema } from "@/lib/validation/tag";

export const dynamic = "force-dynamic";

export const GET = withAuth({ route: "GET /api/v1/tags" }, async ({ supabase, user }) => {
  const tags = await listTags(supabase, user.id);
  return ok(tags);
});

export const POST = withAuth(
  { route: "POST /api/v1/tags" },
  async ({ request, supabase, user }) => {
    const body = await parseJsonBody(request, createTagSchema);
    const created = await createTag(supabase, user.id, body);
    return ok(created, 201);
  },
);
