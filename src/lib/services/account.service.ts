import type { SupabaseClient, User } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { mapProfileToMeDTO } from "@/lib/api/mappers";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { MeDTO } from "@/types/api";
import type { Database } from "@/types/database";

const DISH_IMAGES_BUCKET = "dish-images";
const STORAGE_LIST_PAGE_SIZE = 1000;
const STORAGE_REMOVE_CHUNK_SIZE = 100;

/**
 * Fetches the authenticated user's profile via RLS and returns `MeDTO`.
 */
export async function getMe(supabase: SupabaseClient<Database>, user: User): Promise<MeDTO> {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new AppError("INTERNAL", "Unable to load profile.");
  }

  return mapProfileToMeDTO(user, profile);
}

/**
 * Updates `profiles.display_name` for the authenticated user via RLS and returns `MeDTO`.
 */
export async function updateDisplayName(
  supabase: SupabaseClient<Database>,
  user: User,
  displayName: string | null,
): Promise<MeDTO> {
  const { data: updated, error } = await supabase
    .from("profiles")
    .update({ display_name: displayName })
    .eq("id", user.id)
    .select("display_name")
    .single();

  if (error || !updated) {
    throw new AppError("INTERNAL", "Unable to update display name.");
  }

  return mapProfileToMeDTO(user, updated);
}

/**
 * Walks `{userId}/` across every nested subfolder in `dish-images` (docs/05 §4.4)
 * because Supabase Storage `.list(prefix)` returns one directory level at a time.
 */
async function collectUserStoragePaths(
  admin: SupabaseClient<Database>,
  userId: string,
): Promise<string[]> {
  const filePaths: string[] = [];
  const prefixQueue: string[] = [userId];

  while (prefixQueue.length > 0) {
    const currentPrefix = prefixQueue.pop();
    if (!currentPrefix) continue;

    let offset = 0;
    while (true) {
      const { data: entries, error } = await admin.storage
        .from(DISH_IMAGES_BUCKET)
        .list(currentPrefix, { limit: STORAGE_LIST_PAGE_SIZE, offset });

      if (error) {
        throw new AppError("INTERNAL", "Unable to list stored files for deletion.");
      }

      if (!entries || entries.length === 0) {
        break;
      }

      for (const entry of entries) {
        if (!entry.name) continue;
        const fullPath = `${currentPrefix}/${entry.name}`;
        if (entry.id === null) {
          // Directory node: push subfolder path (e.g. {userId}/{dishId}) to inspect its files.
          prefixQueue.push(fullPath);
        } else {
          filePaths.push(fullPath);
        }
      }

      if (entries.length < STORAGE_LIST_PAGE_SIZE) {
        break;
      }
      offset += STORAGE_LIST_PAGE_SIZE;
    }
  }

  return filePaths;
}

/**
 * Permanently removes all storage objects under `{userId}/` and deletes the auth user,
 * letting Postgres `ON DELETE CASCADE` purge every user-owned row (AC-ISO-04, NN-02).
 */
export async function deleteAccount(userId: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  const objectPaths = await collectUserStoragePaths(admin, userId);

  for (let i = 0; i < objectPaths.length; i += STORAGE_REMOVE_CHUNK_SIZE) {
    const chunk = objectPaths.slice(i, i + STORAGE_REMOVE_CHUNK_SIZE);
    const { error: removeError } = await admin.storage.from(DISH_IMAGES_BUCKET).remove(chunk);
    if (removeError) {
      throw new AppError("INTERNAL", "Unable to delete stored files.");
    }
  }

  // Delete meal plans explicitly before auth.admin.deleteUser: when auth.users cascades onto dishes,
  // meal_plan_slots' ON DELETE SET NULL (dish_id) trigger touch_plan_on_slot_change() executes
  // as supabase_auth_admin, which lacks UPDATE privileges on public.meal_plans (SQLSTATE 42501).
  const { error: plansDeleteError } = await admin.from("meal_plans").delete().eq("user_id", userId);
  if (plansDeleteError) {
    throw new AppError("INTERNAL", "Unable to delete meal plans.");
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    throw new AppError("INTERNAL", "Unable to delete account.");
  }
}
