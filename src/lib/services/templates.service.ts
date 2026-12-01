import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import {
  mapTagToRef,
  mapTemplateToDTO,
  type TagDbRow,
  type TemplateDbRow,
} from "@/lib/api/mappers";
import { LIMITS } from "@/lib/constants";
import { normalize } from "@/lib/domain/normalize";
import type { TagRef, TemplateDTO, TemplateSaveBody, TemplateSlotDTO } from "@/types/api";
import type { Database } from "@/types/database";

async function hydrateTemplates(
  supabase: SupabaseClient<Database>,
  userId: string,
  templates: readonly TemplateDbRow[],
): Promise<TemplateDTO[]> {
  if (templates.length === 0) {
    return [];
  }

  const templateIds = templates.map((t) => t.id);
  const { data: slotRows, error: slotErr } = await supabase
    .from("meal_template_slots")
    .select("template_id, position, tag_id")
    .eq("user_id", userId)
    .in("template_id", templateIds)
    .order("position", { ascending: true });

  if (slotErr) {
    throw new AppError("INTERNAL", "Unable to load template slots.");
  }

  const tagIds = Array.from(new Set((slotRows ?? []).map((slot) => slot.tag_id)));
  const tagMap = new Map<string, TagRef>();

  if (tagIds.length > 0) {
    const { data: tagRows, error: tagErr } = await supabase
      .from("tags")
      .select("id, user_id, name, color, system_rank")
      .in("id", tagIds);

    if (tagErr) {
      throw new AppError("INTERNAL", "Unable to load template tags.");
    }

    for (const tagRow of (tagRows ?? []) as TagDbRow[]) {
      tagMap.set(tagRow.id, mapTagToRef(tagRow));
    }
  }

  const slotsByTemplate = new Map<string, TemplateSlotDTO[]>();
  for (const row of slotRows ?? []) {
    const tagRef = tagMap.get(row.tag_id);
    if (!tagRef) continue;
    let bucket = slotsByTemplate.get(row.template_id);
    if (!bucket) {
      bucket = [];
      slotsByTemplate.set(row.template_id, bucket);
    }
    bucket.push({
      position: row.position,
      tag: tagRef,
    });
  }

  return templates.map((template) =>
    mapTemplateToDTO(template, slotsByTemplate.get(template.id) ?? []),
  );
}

/**
 * Lists the user's daily meal templates ordered with the default template first,
 * then `updated_at DESC` (docs/03 §6.4).
 */
export async function listTemplates(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<TemplateDTO[]> {
  const { data: templates, error } = await supabase
    .from("meal_templates")
    .select("id, name, is_default, created_at, updated_at")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) {
    throw new AppError("INTERNAL", "Unable to load templates.");
  }

  return hydrateTemplates(supabase, userId, templates ?? []);
}

/**
 * Fetches one template by ID for the authenticated user; masks missing/foreign IDs as 404.
 */
export async function getTemplateById(
  supabase: SupabaseClient<Database>,
  userId: string,
  templateId: string,
): Promise<TemplateDTO> {
  const { data: template, error } = await supabase
    .from("meal_templates")
    .select("id, name, is_default, created_at, updated_at")
    .eq("id", templateId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new AppError("INTERNAL", "Unable to load template.");
  }

  if (!template) {
    throw new AppError("NOT_FOUND", "Template not found.");
  }

  const hydrated = await hydrateTemplates(supabase, userId, [template]);
  const first = hydrated[0];
  if (!first) {
    throw new AppError("NOT_FOUND", "Template not found.");
  }
  return first;
}

/**
 * Atomically creates or replaces a daily meal template via the `save_template` RPC (AC-TPL-02, AC-TPL-03).
 */
export async function saveTemplate(
  supabase: SupabaseClient<Database>,
  userId: string,
  templateId: string | null,
  body: TemplateSaveBody,
): Promise<TemplateDTO> {
  const nameNormalized = normalize(body.name);
  if (nameNormalized.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Check your inputs and try again.", [
      { path: "name", message: "Enter a template name" },
    ]);
  }

  if (templateId !== null) {
    const { data: existing, error: fetchErr } = await supabase
      .from("meal_templates")
      .select("id")
      .eq("id", templateId)
      .eq("user_id", userId)
      .maybeSingle();

    if (fetchErr) {
      throw new AppError("INTERNAL", "Unable to verify template.");
    }
    if (!existing) {
      throw new AppError("NOT_FOUND", "Template not found.");
    }
  } else {
    const { count, error: countErr } = await supabase
      .from("meal_templates")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);

    if (countErr) {
      throw new AppError("INTERNAL", "Unable to check template limit.");
    }

    if ((count ?? 0) >= LIMITS.TEMPLATES_PER_USER_MAX) {
      throw new AppError(
        "LIMIT_REACHED",
        `You've reached the limit of ${LIMITS.TEMPLATES_PER_USER_MAX} templates. Delete one to add another.`,
        { limit: "templates", max: LIMITS.TEMPLATES_PER_USER_MAX },
      );
    }
  }

  let collisionQuery = supabase
    .from("meal_templates")
    .select("id")
    .eq("user_id", userId)
    .eq("name_normalized", nameNormalized);

  if (templateId !== null) {
    collisionQuery = collisionQuery.neq("id", templateId);
  }

  const { data: collision, error: collisionErr } = await collisionQuery.limit(1);
  if (collisionErr) {
    throw new AppError("INTERNAL", "Unable to check template name.");
  }
  if ((collision ?? []).length > 0) {
    throw new AppError("TEMPLATE_NAME_TAKEN", `You already have a template named "${body.name}".`);
  }

  const uniqueTagIds = Array.from(new Set(body.tagIds));
  const { data: visibleTags, error: tagErr } = await supabase
    .from("tags")
    .select("id")
    .or(`user_id.is.null,user_id.eq.${userId}`)
    .in("id", uniqueTagIds);

  if (tagErr) {
    throw new AppError("INTERNAL", "Unable to validate selected tags.");
  }

  if ((visibleTags ?? []).length !== uniqueTagIds.length) {
    throw new AppError("INVALID_REFERENCE", "One or more selected tags no longer exist.", {
      field: "tagIds",
    });
  }

  const { data: savedId, error: rpcErr } = await supabase.rpc("save_template", {
    p_template_id: templateId ?? undefined,
    p_name: body.name,
    p_name_normalized: nameNormalized,
    p_is_default: body.isDefault,
    p_tag_ids: body.tagIds,
  });

  if (rpcErr || !savedId) {
    if (rpcErr?.code === "P0002" || rpcErr?.message?.includes("NOT_FOUND")) {
      throw new AppError("NOT_FOUND", "Template not found.");
    }
    if (rpcErr?.code === "23505") {
      throw new AppError(
        "TEMPLATE_NAME_TAKEN",
        `You already have a template named "${body.name}".`,
      );
    }
    if (rpcErr?.code === "23503" || rpcErr?.message?.includes("INVALID_REFERENCE")) {
      throw new AppError("INVALID_REFERENCE", "One or more selected tags no longer exist.", {
        field: "tagIds",
      });
    }
    if (rpcErr?.code === "23514" && rpcErr.details?.includes("templates:10")) {
      throw new AppError(
        "LIMIT_REACHED",
        `You've reached the limit of ${LIMITS.TEMPLATES_PER_USER_MAX} templates. Delete one to add another.`,
        { limit: "templates", max: LIMITS.TEMPLATES_PER_USER_MAX },
      );
    }
    throw new AppError("INTERNAL", "Unable to save template.");
  }

  return getTemplateById(supabase, userId, savedId);
}

/**
 * Deletes a template via `delete_template` RPC, promoting the most recently updated
 * remaining template to default if needed and allowing deletion down to 0 templates (AC-TPL-03).
 */
export async function deleteTemplate(
  supabase: SupabaseClient<Database>,
  _userId: string,
  templateId: string,
): Promise<void> {
  const { error } = await supabase.rpc("delete_template", {
    p_template_id: templateId,
  });

  if (error) {
    if (error.code === "P0002" || error.message?.includes("NOT_FOUND")) {
      throw new AppError("NOT_FOUND", "Template not found.");
    }
    throw new AppError("INTERNAL", "Unable to delete template.");
  }
}
