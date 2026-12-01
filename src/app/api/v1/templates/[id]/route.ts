import { noContent, ok } from "@/lib/api/response";
import { parseJsonBody, parseUuidParam, withAuth } from "@/lib/api/with-auth";
import { deleteTemplate, getTemplateById, saveTemplate } from "@/lib/services/templates.service";
import { templateSaveSchema } from "@/lib/validation/template";

export const dynamic = "force-dynamic";

export const GET = withAuth<{ id: string }>(
  { route: "GET /api/v1/templates/[id]" },
  async ({ supabase, user }, params) => {
    const templateId = parseUuidParam(params.id);
    const template = await getTemplateById(supabase, user.id, templateId);
    return ok(template);
  },
);

export const PUT = withAuth<{ id: string }>(
  { route: "PUT /api/v1/templates/[id]" },
  async ({ request, supabase, user }, params) => {
    const templateId = parseUuidParam(params.id);
    const body = await parseJsonBody(request, templateSaveSchema);
    const updated = await saveTemplate(supabase, user.id, templateId, body);
    return ok(updated);
  },
);

export const DELETE = withAuth<{ id: string }>(
  { route: "DELETE /api/v1/templates/[id]" },
  async ({ supabase, user }, params) => {
    const templateId = parseUuidParam(params.id);
    await deleteTemplate(supabase, user.id, templateId);
    return noContent();
  },
);
