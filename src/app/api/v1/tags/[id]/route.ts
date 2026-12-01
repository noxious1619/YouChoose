import { noContent, ok } from "@/lib/api/response";
import { parseJsonBody, parseUuidParam, withAuth } from "@/lib/api/with-auth";
import { deleteTag, updateTag } from "@/lib/services/tags.service";
import { updateTagSchema } from "@/lib/validation/tag";

export const dynamic = "force-dynamic";

export const PATCH = withAuth<{ id: string }>(
  { route: "PATCH /api/v1/tags/[id]" },
  async ({ request, supabase, user }, params) => {
    const tagId = parseUuidParam(params.id);
    const body = await parseJsonBody(request, updateTagSchema);
    const updated = await updateTag(supabase, user.id, tagId, body);
    return ok(updated);
  },
);

export const DELETE = withAuth<{ id: string }>(
  { route: "DELETE /api/v1/tags/[id]" },
  async ({ supabase, user }, params) => {
    const tagId = parseUuidParam(params.id);
    await deleteTag(supabase, user.id, tagId);
    return noContent();
  },
);
