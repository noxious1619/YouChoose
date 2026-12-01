import { ok } from "@/lib/api/response";
import { parseJsonBody, withAuth } from "@/lib/api/with-auth";
import { listTemplates, saveTemplate } from "@/lib/services/templates.service";
import { templateSaveSchema } from "@/lib/validation/template";

export const dynamic = "force-dynamic";

export const GET = withAuth({ route: "GET /api/v1/templates" }, async ({ supabase, user }) => {
  const templates = await listTemplates(supabase, user.id);
  return ok(templates);
});

export const POST = withAuth(
  { route: "POST /api/v1/templates" },
  async ({ request, supabase, user }) => {
    const body = await parseJsonBody(request, templateSaveSchema);
    const created = await saveTemplate(supabase, user.id, null, body);
    return ok(created, 201);
  },
);
