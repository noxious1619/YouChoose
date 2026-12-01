import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { mapTagToDTO } from "@/lib/api/mappers";
import { LIMITS, type TagColor } from "@/lib/constants";
import { normalize } from "@/lib/domain/normalize";
import type { TagDTO } from "@/types/api";
import type { Database } from "@/types/database";

const TAG_COLLATOR = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
});

function isPgErrorCode(error: { code?: string; message?: string }, targetCode: string): boolean {
  return error.code === targetCode || Boolean(error.message?.includes("TAG_NAME_TAKEN"));
}

async function listBlockingTemplates(
  supabase: SupabaseClient<Database>,
  userId: string,
  tagId: string,
): Promise<Array<{ id: string; name: string }>> {
  const { data: slotRows, error: slotErr } = await supabase
    .from("meal_template_slots")
    .select("template_id")
    .eq("user_id", userId)
    .eq("tag_id", tagId);

  if (slotErr) {
    throw new AppError("INTERNAL", "Unable to check templates using this tag.");
  }

  const templateIds = Array.from(new Set((slotRows ?? []).map((row) => row.template_id)));
  if (templateIds.length === 0) {
    return [];
  }

  const { data: templates, error: tplErr } = await supabase
    .from("meal_templates")
    .select("id, name")
    .eq("user_id", userId)
    .in("id", templateIds);

  if (tplErr) {
    throw new AppError("INTERNAL", "Unable to load templates using this tag.");
  }

  return (templates ?? [])
    .map((t) => ({ id: t.id, name: t.name }))
    .sort((a, b) => TAG_COLLATOR.compare(a.name, b.name));
}

/**
 * Lists all 6 built-in system tags (ordered by `system_rank`) followed by
 * the user's custom tags (ordered A-Z) with dish counts (docs/03 §6.2).
 */
export async function listTags(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<TagDTO[]> {
  const [tagsResult, dishTagsResult] = await Promise.all([
    supabase
      .from("tags")
      .select("id, user_id, name, name_normalized, color, system_rank")
      .or(`user_id.is.null,user_id.eq.${userId}`),
    supabase.from("dish_tags").select("tag_id").eq("user_id", userId),
  ]);

  if (tagsResult.error || dishTagsResult.error) {
    throw new AppError("INTERNAL", "Unable to load tags.");
  }

  const counts = new Map<string, number>();
  for (const row of dishTagsResult.data ?? []) {
    counts.set(row.tag_id, (counts.get(row.tag_id) ?? 0) + 1);
  }

  const rows = [...(tagsResult.data ?? [])];
  rows.sort((a, b) => {
    const aSys = a.user_id === null;
    const bSys = b.user_id === null;
    if (aSys && bSys) {
      return (a.system_rank ?? 0) - (b.system_rank ?? 0);
    }
    if (aSys !== bSys) {
      return aSys ? -1 : 1;
    }
    const nameCmp = TAG_COLLATOR.compare(a.name_normalized, b.name_normalized);
    if (nameCmp !== 0) return nameCmp;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  return rows.map((row) => mapTagToDTO(row, counts.get(row.id) ?? 0));
}

/**
 * Creates a custom tag for the user, enforcing the 30-tag limit and
 * case-insensitive uniqueness across system + own tags (AC-TAG-02, AC-TAG-05).
 */
export async function createTag(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: { name: string; color: TagColor },
): Promise<TagDTO> {
  const nameNormalized = normalize(input.name);
  if (nameNormalized.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Check your inputs and try again.", [
      { path: "name", message: "Enter a tag name" },
    ]);
  }

  const { count: customCount, error: countErr } = await supabase
    .from("tags")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  if (countErr) {
    throw new AppError("INTERNAL", "Unable to verify custom tag limit.");
  }

  if ((customCount ?? 0) >= LIMITS.CUSTOM_TAGS_PER_USER_MAX) {
    throw new AppError(
      "LIMIT_REACHED",
      `You've reached the limit of ${LIMITS.CUSTOM_TAGS_PER_USER_MAX} custom tags. Delete one to add another.`,
      { limit: "tags", max: LIMITS.CUSTOM_TAGS_PER_USER_MAX },
    );
  }

  const { data: collision, error: collisionErr } = await supabase
    .from("tags")
    .select("id")
    .or(`user_id.is.null,user_id.eq.${userId}`)
    .eq("name_normalized", nameNormalized)
    .limit(1);

  if (collisionErr) {
    throw new AppError("INTERNAL", "Unable to verify tag uniqueness.");
  }

  if ((collision ?? []).length > 0) {
    throw new AppError("TAG_NAME_TAKEN", `You already have a tag named "${input.name}".`);
  }

  const { data: created, error: insertErr } = await supabase
    .from("tags")
    .insert({
      user_id: userId,
      name: input.name,
      name_normalized: nameNormalized,
      color: input.color,
    })
    .select("id, user_id, name, color, system_rank")
    .single();

  if (insertErr) {
    if (isPgErrorCode(insertErr, "23505")) {
      throw new AppError("TAG_NAME_TAKEN", `You already have a tag named "${input.name}".`);
    }
    throw new AppError("INTERNAL", "Unable to create tag.");
  }

  return mapTagToDTO(created, 0);
}

/**
 * Updates a custom tag name and/or color. Built-in tags return 403 `SYSTEM_TAG_IMMUTABLE`;
 * foreign or missing tags return 404 `NOT_FOUND` (NN-01, AC-TAG-01).
 */
export async function updateTag(
  supabase: SupabaseClient<Database>,
  userId: string,
  tagId: string,
  input: { name?: string; color?: TagColor },
): Promise<TagDTO> {
  const { data: existing, error: fetchErr } = await supabase
    .from("tags")
    .select("id, user_id, name, color, system_rank")
    .eq("id", tagId)
    .maybeSingle();

  if (fetchErr) {
    throw new AppError("INTERNAL", "Unable to load tag.");
  }
  if (!existing) {
    throw new AppError("NOT_FOUND", "Tag not found.");
  }
  if (existing.user_id === null) {
    throw new AppError("SYSTEM_TAG_IMMUTABLE", "Built-in tags can't be edited.");
  }
  if (existing.user_id !== userId) {
    throw new AppError("NOT_FOUND", "Tag not found.");
  }

  const patch: Database["public"]["Tables"]["tags"]["Update"] = {};
  if (input.name !== undefined) {
    const nameNormalized = normalize(input.name);
    if (nameNormalized.length === 0) {
      throw new AppError("VALIDATION_ERROR", "Check your inputs and try again.", [
        { path: "name", message: "Enter a tag name" },
      ]);
    }

    const { data: collision, error: collisionErr } = await supabase
      .from("tags")
      .select("id")
      .or(`user_id.is.null,user_id.eq.${userId}`)
      .eq("name_normalized", nameNormalized)
      .neq("id", tagId)
      .limit(1);

    if (collisionErr) {
      throw new AppError("INTERNAL", "Unable to verify tag uniqueness.");
    }
    if ((collision ?? []).length > 0) {
      throw new AppError("TAG_NAME_TAKEN", `You already have a tag named "${input.name}".`);
    }

    patch.name = input.name;
    patch.name_normalized = nameNormalized;
  }

  if (input.color !== undefined) {
    patch.color = input.color;
  }

  const { data: updated, error: updateErr } = await supabase
    .from("tags")
    .update(patch)
    .eq("id", tagId)
    .eq("user_id", userId)
    .select("id, user_id, name, color, system_rank")
    .single();

  if (updateErr) {
    if (isPgErrorCode(updateErr, "23505")) {
      throw new AppError(
        "TAG_NAME_TAKEN",
        `You already have a tag named "${input.name ?? existing.name}".`,
      );
    }
    throw new AppError("INTERNAL", "Unable to update tag.");
  }

  const { count: dishCount, error: countErr } = await supabase
    .from("dish_tags")
    .select("dish_id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("tag_id", tagId);

  if (countErr) {
    throw new AppError("INTERNAL", "Unable to count dishes using this tag.");
  }

  return mapTagToDTO(updated, dishCount ?? 0);
}

/**
 * Deletes a custom tag unless still used in `meal_template_slots` (409 `TAG_IN_USE_BY_TEMPLATE`
 * returning the list of blocking templates per AC-TAG-04). Built-in tags return 403 `SYSTEM_TAG_IMMUTABLE`.
 */
export async function deleteTag(
  supabase: SupabaseClient<Database>,
  userId: string,
  tagId: string,
): Promise<void> {
  const { data: existing, error: fetchErr } = await supabase
    .from("tags")
    .select("id, user_id")
    .eq("id", tagId)
    .maybeSingle();

  if (fetchErr) {
    throw new AppError("INTERNAL", "Unable to load tag.");
  }
  if (!existing) {
    throw new AppError("NOT_FOUND", "Tag not found.");
  }
  if (existing.user_id === null) {
    throw new AppError("SYSTEM_TAG_IMMUTABLE", "Built-in tags can't be deleted.");
  }
  if (existing.user_id !== userId) {
    throw new AppError("NOT_FOUND", "Tag not found.");
  }

  const blocking = await listBlockingTemplates(supabase, userId, tagId);
  if (blocking.length > 0) {
    throw new AppError(
      "TAG_IN_USE_BY_TEMPLATE",
      "Remove this tag from your templates before deleting it.",
      { templates: blocking },
    );
  }

  const { error: deleteErr } = await supabase
    .from("tags")
    .delete()
    .eq("id", tagId)
    .eq("user_id", userId);

  if (deleteErr) {
    if (deleteErr.code === "23503") {
      const raceBlocking = await listBlockingTemplates(supabase, userId, tagId);
      throw new AppError(
        "TAG_IN_USE_BY_TEMPLATE",
        "Remove this tag from your templates before deleting it.",
        { templates: raceBlocking },
      );
    }
    throw new AppError("INTERNAL", "Unable to delete tag.");
  }
}
