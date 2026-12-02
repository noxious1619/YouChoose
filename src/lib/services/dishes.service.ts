import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import {
  type DishIndexDbRow,
  mapDishToDTO,
  mapDishToIndexItem,
  type TagDbRow,
} from "@/lib/api/mappers";
import { LIMITS, UNIT_ORDER, type IngredientUnit } from "@/lib/constants";
import { normalize } from "@/lib/domain/normalize";
import {
  type DishSortOption,
  filterDishes,
  prepareDishIndex,
  type TagMatchMode,
} from "@/lib/domain/search";
import { parseYouTubeUrl } from "@/lib/domain/youtube";
import { sniffImageMagicBytes } from "@/lib/image/magic-bytes";
import type {
  DishDTO,
  DishIndexItem,
  DishSaveBody,
  DishSearchResult,
  DishTagDTO,
  ImageUploadResponseDTO,
  IngredientSuggestionDTO,
} from "@/types/api";
import type { Database } from "@/types/database";

const DISH_IMAGES_BUCKET = "dish-images";

const COLLATOR = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
});

function sortTagsForDish(rows: readonly (TagDbRow & { name_normalized: string })[]): DishTagDTO[] {
  return [...rows]
    .sort((a, b) => {
      const aSys = a.user_id === null;
      const bSys = b.user_id === null;
      if (aSys && bSys) {
        return (a.system_rank ?? 0) - (b.system_rank ?? 0);
      }
      if (aSys !== bSys) {
        return aSys ? -1 : 1;
      }
      const nameCmp = COLLATOR.compare(a.name_normalized, b.name_normalized);
      if (nameCmp !== 0) return nameCmp;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    })
    .map((row) => ({
      id: row.id,
      name: row.name,
      color: row.color,
      isSystem: row.user_id === null,
    }));
}

/**
 * Batch-signs non-null `dish-images` object paths in one Storage API round-trip (docs/05 §4.3).
 */
export async function signDishImageUrls(
  supabase: SupabaseClient<Database>,
  imagePaths: readonly (string | null | undefined)[],
): Promise<Map<string, string>> {
  const uniquePaths = Array.from(
    new Set(imagePaths.filter((p): p is string => typeof p === "string" && p.length > 0)),
  );
  const urlMap = new Map<string, string>();
  if (uniquePaths.length === 0) {
    return urlMap;
  }

  const { data, error } = await supabase.storage
    .from(DISH_IMAGES_BUCKET)
    .createSignedUrls(uniquePaths, LIMITS.SIGNED_URL_TTL_SECONDS);

  if (error || !data) {
    return urlMap;
  }

  for (const item of data) {
    if (!item.error && item.path && item.signedUrl) {
      urlMap.set(item.path, item.signedUrl);
    }
  }

  return urlMap;
}

/**
 * Loads the user's raw `DishIndexItem[]` (one batch URL sign for all photos).
 * Reused by both `GET /dishes` and Phase 6 generator pools (`docs/02` §9).
 */
export async function listDishIndexItems(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<DishIndexItem[]> {
  const [dishesResult, ingredientsResult, dishTagsResult] = await Promise.all([
    supabase
      .from("dishes")
      .select("id, name, image_path, created_at, updated_at")
      .eq("user_id", userId),
    supabase
      .from("dish_ingredients")
      .select("dish_id, name, name_normalized, position")
      .eq("user_id", userId)
      .order("position", { ascending: true }),
    supabase.from("dish_tags").select("dish_id, tag_id").eq("user_id", userId),
  ]);

  if (dishesResult.error || ingredientsResult.error || dishTagsResult.error) {
    throw new AppError("INTERNAL", "Unable to load dishes.");
  }

  const dishes = (dishesResult.data ?? []) as DishIndexDbRow[];
  const signedUrls = await signDishImageUrls(
    supabase,
    dishes.map((dish) => dish.image_path),
  );

  const ingredientNamesByDish = new Map<string, string[]>();
  const seenNormByDish = new Map<string, Set<string>>();

  for (const row of ingredientsResult.data ?? []) {
    let seenSet = seenNormByDish.get(row.dish_id);
    let names = ingredientNamesByDish.get(row.dish_id);
    if (!seenSet || !names) {
      seenSet = new Set<string>();
      names = [];
      seenNormByDish.set(row.dish_id, seenSet);
      ingredientNamesByDish.set(row.dish_id, names);
    }
    if (!seenSet.has(row.name_normalized)) {
      seenSet.add(row.name_normalized);
      names.push(row.name);
    }
  }

  const tagIdsByDish = new Map<string, string[]>();
  for (const row of dishTagsResult.data ?? []) {
    let tagIds = tagIdsByDish.get(row.dish_id);
    if (!tagIds) {
      tagIds = [];
      tagIdsByDish.set(row.dish_id, tagIds);
    }
    tagIds.push(row.tag_id);
  }

  return dishes.map((dish) =>
    mapDishToIndexItem(
      dish,
      tagIdsByDish.get(dish.id) ?? [],
      ingredientNamesByDish.get(dish.id) ?? [],
      dish.image_path ? (signedUrls.get(dish.image_path) ?? null) : null,
    ),
  );
}

/**
 * Runs the shared pure `filterDishes()` algorithm over the user's dish index (`docs/03` §6.3).
 */
export async function listDishes(
  supabase: SupabaseClient<Database>,
  userId: string,
  options: {
    q?: string;
    tagIds?: string[];
    tagMatch?: TagMatchMode;
    sort?: DishSortOption;
  } = {},
): Promise<DishSearchResult[]> {
  const indexItems = await listDishIndexItems(supabase, userId);
  const prepared = prepareDishIndex(indexItems);
  return filterDishes(prepared, options);
}

/**
 * Loads full `DishDTO` including ingredients, tags, signed image URL, and `usage.plannedSlotCount`
 * (`docs/03` §6.3, `docs/02` §9). Foreign or missing IDs throw 404 `NOT_FOUND`.
 */
export async function getDishById(
  supabase: SupabaseClient<Database>,
  userId: string,
  dishId: string,
): Promise<DishDTO> {
  const { data: dish, error: dishErr } = await supabase
    .from("dishes")
    .select(
      "id, name, instructions, youtube_url, youtube_video_id, image_path, created_at, updated_at",
    )
    .eq("id", dishId)
    .eq("user_id", userId)
    .maybeSingle();

  if (dishErr) {
    throw new AppError("INTERNAL", "Unable to load dish.");
  }
  if (!dish) {
    throw new AppError("NOT_FOUND", "Dish not found.");
  }

  const [ingredientsRes, dishTagsRes, usageRes, signedUrlMap] = await Promise.all([
    supabase
      .from("dish_ingredients")
      .select("id, name, quantity, unit")
      .eq("dish_id", dishId)
      .eq("user_id", userId)
      .order("position", { ascending: true }),
    supabase.from("dish_tags").select("tag_id").eq("dish_id", dishId).eq("user_id", userId),
    supabase
      .from("meal_plan_slots")
      .select("id", { count: "exact", head: true })
      .eq("dish_id", dishId)
      .eq("user_id", userId),
    signDishImageUrls(supabase, [dish.image_path]),
  ]);

  if (ingredientsRes.error || dishTagsRes.error || usageRes.error) {
    throw new AppError("INTERNAL", "Unable to load dish details.");
  }

  const tagIds = (dishTagsRes.data ?? []).map((row) => row.tag_id);
  let dishTags: DishTagDTO[] = [];

  if (tagIds.length > 0) {
    const { data: tagRows, error: tagsErr } = await supabase
      .from("tags")
      .select("id, user_id, name, name_normalized, color, system_rank")
      .or(`user_id.is.null,user_id.eq.${userId}`)
      .in("id", tagIds);

    if (tagsErr) {
      throw new AppError("INTERNAL", "Unable to load dish tags.");
    }

    dishTags = sortTagsForDish((tagRows ?? []) as Array<TagDbRow & { name_normalized: string }>);
  }

  const imageUrl = dish.image_path ? (signedUrlMap.get(dish.image_path) ?? null) : null;
  return mapDishToDTO(dish, dishTags, ingredientsRes.data ?? [], imageUrl, usageRes.count ?? 0);
}

/**
 * Atomically creates or replaces a dish via the `save_dish` Postgres RPC (`docs/03` §6.3).
 * Never alters `image_path` (handled exclusively by image endpoints).
 */
export async function saveDish(
  supabase: SupabaseClient<Database>,
  userId: string,
  dishId: string | null,
  body: DishSaveBody,
): Promise<DishDTO> {
  const nameNormalized = normalize(body.name);
  if (nameNormalized.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Check your inputs and try again.", [
      { path: "name", message: "Enter a dish name" },
    ]);
  }

  let parsedYoutubeId: string | undefined;
  if (body.youtubeUrl !== null) {
    const parsed = parseYouTubeUrl(body.youtubeUrl);
    if (!parsed) {
      throw new AppError("VALIDATION_ERROR", "Check your inputs and try again.", [
        { path: "youtubeUrl", message: "Use a youtube.com or youtu.be link." },
      ]);
    }
    parsedYoutubeId = parsed.videoId;
  }

  if (dishId !== null) {
    const { data: existing, error: fetchErr } = await supabase
      .from("dishes")
      .select("id")
      .eq("id", dishId)
      .eq("user_id", userId)
      .maybeSingle();

    if (fetchErr) {
      throw new AppError("INTERNAL", "Unable to verify dish.");
    }
    if (!existing) {
      throw new AppError("NOT_FOUND", "Dish not found.");
    }
  } else {
    const { count, error: countErr } = await supabase
      .from("dishes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);

    if (countErr) {
      throw new AppError("INTERNAL", "Unable to verify dish limit.");
    }

    if ((count ?? 0) >= LIMITS.DISHES_PER_USER) {
      throw new AppError(
        "LIMIT_REACHED",
        `You've reached the limit of ${LIMITS.DISHES_PER_USER} dishes. Delete one to add another.`,
        { limit: "dishes", max: LIMITS.DISHES_PER_USER },
      );
    }
  }

  if (body.tagIds.length > 0) {
    const { data: visibleTags, error: tagErr } = await supabase
      .from("tags")
      .select("id")
      .or(`user_id.is.null,user_id.eq.${userId}`)
      .in("id", body.tagIds);

    if (tagErr) {
      throw new AppError("INTERNAL", "Unable to validate tags.");
    }
    if ((visibleTags ?? []).length !== body.tagIds.length) {
      throw new AppError("INVALID_REFERENCE", "One or more selected tags no longer exist.", {
        field: "tagIds",
      });
    }
  }

  const ingredientsPayload = body.ingredients.map((ing) => ({
    name: ing.name,
    nameNormalized: normalize(ing.name),
    quantity: ing.unit === "pinch" ? 1 : ing.quantity,
    unit: ing.unit,
  }));

  const { data: savedId, error: rpcErr } = await supabase.rpc("save_dish", {
    p_dish_id: dishId ?? undefined,
    p_name: body.name,
    p_name_normalized: nameNormalized,
    p_instructions: body.instructions ?? undefined,
    p_youtube_url: body.youtubeUrl ?? undefined,
    p_youtube_video_id: parsedYoutubeId,
    p_tag_ids: body.tagIds,
    p_ingredients: ingredientsPayload,
  });

  if (rpcErr || !savedId) {
    if (rpcErr?.code === "P0002" || rpcErr?.message?.includes("NOT_FOUND")) {
      throw new AppError("NOT_FOUND", "Dish not found.");
    }
    if (rpcErr?.code === "23503" || rpcErr?.message?.includes("INVALID_REFERENCE")) {
      throw new AppError("INVALID_REFERENCE", "One or more selected tags no longer exist.", {
        field: "tagIds",
      });
    }
    if (rpcErr?.code === "23514" && rpcErr.details?.includes("dishes:500")) {
      throw new AppError(
        "LIMIT_REACHED",
        `You've reached the limit of ${LIMITS.DISHES_PER_USER} dishes. Delete one to add another.`,
        { limit: "dishes", max: LIMITS.DISHES_PER_USER },
      );
    }
    throw new AppError("INTERNAL", "Unable to save dish.");
  }

  return getDishById(supabase, userId, savedId);
}

function logStorageCleanupWarning(route: string, userId: string): void {
  console.warn(
    JSON.stringify({
      level: "warn",
      route,
      userIdPrefix: userId.slice(0, 8),
      message: "best_effort_storage_remove_failed",
    }),
  );
}

/**
 * Deletes a dish (setting referencing `meal_plan_slots.dish_id` to NULL via FK)
 * and cleans up its stored image object best-effort (`docs/03` §6.3, `05` §7.1).
 */
export async function deleteDish(
  supabase: SupabaseClient<Database>,
  userId: string,
  dishId: string,
): Promise<void> {
  const { data: existing, error: fetchErr } = await supabase
    .from("dishes")
    .select("id, image_path")
    .eq("id", dishId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchErr) {
    throw new AppError("INTERNAL", "Unable to load dish.");
  }
  if (!existing) {
    throw new AppError("NOT_FOUND", "Dish not found.");
  }

  const { error: deleteErr } = await supabase
    .from("dishes")
    .delete()
    .eq("id", dishId)
    .eq("user_id", userId);

  if (deleteErr) {
    throw new AppError("INTERNAL", "Unable to delete dish.");
  }

  if (existing.image_path) {
    const { error: removeErr } = await supabase.storage
      .from(DISH_IMAGES_BUCKET)
      .remove([existing.image_path]);
    if (removeErr) {
      logStorageCleanupWarning("DELETE /api/v1/dishes/[id]", userId);
    }
  }
}

/**
 * Validates size (`<= 2 MB`) and real magic bytes (`JPEG`, `PNG`, `WebP`), uploads to
 * `{userId}/{dishId}/{uuid}.{ext}` via user RLS client, replaces `dishes.image_path`,
 * deletes old object best-effort, and returns a signed URL (`docs/05` §4.2).
 */
export async function uploadDishImage(
  supabase: SupabaseClient<Database>,
  userId: string,
  dishId: string,
  file: File,
): Promise<ImageUploadResponseDTO> {
  const { data: existing, error: fetchErr } = await supabase
    .from("dishes")
    .select("id, image_path")
    .eq("id", dishId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchErr) {
    throw new AppError("INTERNAL", "Unable to load dish.");
  }
  if (!existing) {
    throw new AppError("NOT_FOUND", "Dish not found.");
  }

  if (file.size === 0) {
    throw new AppError("VALIDATION_ERROR", "Choose a photo file to upload.");
  }
  if (file.size > LIMITS.PHOTO_STORED_MAX_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", "That photo is larger than 2 MB.");
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  if (buffer.byteLength > LIMITS.PHOTO_STORED_MAX_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", "That photo is larger than 2 MB.");
  }

  const format = sniffImageMagicBytes(buffer);
  if (!format) {
    throw new AppError(
      "UNSUPPORTED_MEDIA_TYPE",
      "That photo can't be used. Choose a JPEG, PNG or WebP image.",
    );
  }

  const newPath = `${userId}/${dishId}/${crypto.randomUUID()}.${format.ext}`;
  const { error: uploadErr } = await supabase.storage
    .from(DISH_IMAGES_BUCKET)
    .upload(newPath, buffer, {
      contentType: format.mime,
      upsert: false,
    });

  if (uploadErr) {
    throw new AppError("INTERNAL", "Unable to store photo.");
  }

  const { error: updateErr } = await supabase
    .from("dishes")
    .update({ image_path: newPath })
    .eq("id", dishId)
    .eq("user_id", userId);

  if (updateErr) {
    await supabase.storage.from(DISH_IMAGES_BUCKET).remove([newPath]);
    throw new AppError("INTERNAL", "Unable to attach photo to dish.");
  }

  if (existing.image_path && existing.image_path !== newPath) {
    const { error: cleanupErr } = await supabase.storage
      .from(DISH_IMAGES_BUCKET)
      .remove([existing.image_path]);
    if (cleanupErr) {
      logStorageCleanupWarning("PUT /api/v1/dishes/[id]/image", userId);
    }
  }

  const signedMap = await signDishImageUrls(supabase, [newPath]);
  const imageUrl = signedMap.get(newPath);
  if (!imageUrl) {
    throw new AppError("INTERNAL", "Unable to sign uploaded photo URL.");
  }

  return { imageUrl };
}

/**
 * Clears `dishes.image_path` and removes the stored object (`DELETE /api/v1/dishes/[id]/image`).
 */
export async function deleteDishImage(
  supabase: SupabaseClient<Database>,
  userId: string,
  dishId: string,
): Promise<void> {
  const { data: existing, error: fetchErr } = await supabase
    .from("dishes")
    .select("id, image_path")
    .eq("id", dishId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchErr) {
    throw new AppError("INTERNAL", "Unable to load dish.");
  }
  if (!existing) {
    throw new AppError("NOT_FOUND", "Dish not found.");
  }

  if (!existing.image_path) {
    return;
  }

  const { error: updateErr } = await supabase
    .from("dishes")
    .update({ image_path: null })
    .eq("id", dishId)
    .eq("user_id", userId);

  if (updateErr) {
    throw new AppError("INTERNAL", "Unable to remove dish photo.");
  }

  const { error: removeErr } = await supabase.storage
    .from(DISH_IMAGES_BUCKET)
    .remove([existing.image_path]);
  if (removeErr) {
    logStorageCleanupWarning("DELETE /api/v1/dishes/[id]/image", userId);
  }
}

/**
 * Builds the ingredient autocomplete dictionary grouped by `name_normalized`:
 * most frequent raw spelling (tie -> most recently created), usage count, and most frequent unit
 * (tie -> `g, ml, pcs, pinch` order) per docs/03 §4.4 & §6.3.
 */
export async function listIngredients(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<IngredientSuggestionDTO[]> {
  const [ingredientsRes, dishesRes] = await Promise.all([
    supabase
      .from("dish_ingredients")
      .select("id, dish_id, name, name_normalized, unit, position")
      .eq("user_id", userId),
    supabase.from("dishes").select("id, created_at").eq("user_id", userId),
  ]);

  if (ingredientsRes.error || dishesRes.error) {
    throw new AppError("INTERNAL", "Unable to load ingredients.");
  }

  const dishCreatedAt = new Map<string, string>();
  for (const dish of dishesRes.data ?? []) {
    dishCreatedAt.set(dish.id, dish.created_at);
  }

  interface IngredientGroup {
    nameNormalized: string;
    usageCount: number;
    spellings: Map<string, { count: number; latestCreatedAt: string }>;
    units: Map<IngredientUnit, number>;
  }

  const groups = new Map<string, IngredientGroup>();

  for (const row of ingredientsRes.data ?? []) {
    let group = groups.get(row.name_normalized);
    if (!group) {
      group = {
        nameNormalized: row.name_normalized,
        usageCount: 0,
        spellings: new Map(),
        units: new Map(),
      };
      groups.set(row.name_normalized, group);
    }

    group.usageCount += 1;
    const rowCreatedAt = dishCreatedAt.get(row.dish_id) ?? "";

    const existingSpelling = group.spellings.get(row.name);
    if (!existingSpelling) {
      group.spellings.set(row.name, { count: 1, latestCreatedAt: rowCreatedAt });
    } else {
      existingSpelling.count += 1;
      if (rowCreatedAt > existingSpelling.latestCreatedAt) {
        existingSpelling.latestCreatedAt = rowCreatedAt;
      }
    }

    group.units.set(row.unit, (group.units.get(row.unit) ?? 0) + 1);
  }

  const suggestions: IngredientSuggestionDTO[] = [];

  for (const group of groups.values()) {
    let bestName = group.nameNormalized;
    let bestSpellingCount = -1;
    let bestCreatedAt = "";

    for (const [spelling, meta] of group.spellings.entries()) {
      if (
        meta.count > bestSpellingCount ||
        (meta.count === bestSpellingCount && meta.latestCreatedAt > bestCreatedAt)
      ) {
        bestName = spelling;
        bestSpellingCount = meta.count;
        bestCreatedAt = meta.latestCreatedAt;
      }
    }

    let bestUnit: IngredientUnit = UNIT_ORDER[0];
    let bestUnitCount = -1;

    for (const unit of UNIT_ORDER) {
      const count = group.units.get(unit) ?? 0;
      if (count > bestUnitCount) {
        bestUnitCount = count;
        bestUnit = unit;
      }
    }

    suggestions.push({
      name: bestName,
      nameNormalized: group.nameNormalized,
      usageCount: group.usageCount,
      mostUsedUnit: bestUnit,
    });
  }

  suggestions.sort((a, b) => {
    if (b.usageCount !== a.usageCount) return b.usageCount - a.usageCount;
    return COLLATOR.compare(a.name, b.name);
  });

  return suggestions;
}
