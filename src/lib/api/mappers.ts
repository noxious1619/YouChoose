import type { User } from "@supabase/supabase-js";
import type { IngredientUnit, TagColor } from "@/lib/constants";
import type {
  AuthProvider,
  DishDTO,
  DishIndexItem,
  DishIngredientDTO,
  DishTagDTO,
  MeDTO,
  TagDTO,
  TagRef,
  TemplateDTO,
  TemplateSlotDTO,
} from "@/types/api";

function resolveAuthProvider(user: User): AuthProvider {
  const appMeta = user.app_metadata;
  const providers = Array.isArray(appMeta?.providers) ? appMeta.providers : [];
  const hasEmail =
    appMeta?.provider === "email" ||
    providers.includes("email") ||
    (user.identities ?? []).some((identity) => identity.provider === "email");

  if (!hasEmail && (appMeta?.provider === "google" || providers.includes("google"))) {
    return "google";
  }

  return "email";
}

/**
 * Projects an authenticated Supabase user + `profiles` row into `MeDTO` (never leaks raw DB rows).
 */
export function mapProfileToMeDTO(
  user: User,
  profile: { display_name: string | null } | null,
): MeDTO {
  return {
    id: user.id,
    email: user.email ?? "",
    displayName: profile?.display_name ?? null,
    provider: resolveAuthProvider(user),
  };
}

export interface TagDbRow {
  id: string;
  user_id: string | null;
  name: string;
  color: TagColor;
  system_rank: number | null;
}

export function mapTagToRef(row: Pick<TagDbRow, "id" | "name" | "color">): TagRef {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
  };
}

export function mapTagToDTO(row: TagDbRow, dishCount?: number): TagDTO {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    isSystem: row.user_id === null,
    ...(dishCount !== undefined ? { dishCount } : {}),
  };
}

export interface TemplateDbRow {
  id: string;
  name: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export function mapTemplateToDTO(
  row: TemplateDbRow,
  slots: readonly TemplateSlotDTO[],
): TemplateDTO {
  return {
    id: row.id,
    name: row.name,
    isDefault: row.is_default,
    slots: [...slots].sort((a, b) => a.position - b.position),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface DishIndexDbRow {
  id: string;
  name: string;
  image_path: string | null;
  created_at: string;
  updated_at: string;
}

export function mapDishToIndexItem(
  row: DishIndexDbRow,
  tagIds: string[],
  ingredientNames: string[],
  imageUrl: string | null,
): DishIndexItem {
  return {
    id: row.id,
    name: row.name,
    imageUrl,
    tagIds,
    ingredientNames,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface DishDetailDbRow extends DishIndexDbRow {
  instructions: string | null;
  youtube_url: string | null;
  youtube_video_id: string | null;
}

export interface DishIngredientDbRow {
  id: string;
  name: string;
  quantity: number;
  unit: IngredientUnit;
}

export function mapDishToDTO(
  row: DishDetailDbRow,
  tags: DishTagDTO[],
  ingredients: readonly DishIngredientDbRow[],
  imageUrl: string | null,
  plannedSlotCount: number,
): DishDTO {
  const mappedIngredients: DishIngredientDTO[] = ingredients.map((ing) => ({
    id: ing.id,
    name: ing.name,
    quantity: Number(ing.quantity),
    unit: ing.unit,
  }));

  return {
    id: row.id,
    name: row.name,
    instructions: row.instructions,
    youtubeUrl: row.youtube_url,
    youtubeVideoId: row.youtube_video_id,
    imageUrl,
    tags,
    ingredients: mappedIngredients,
    usage: {
      plannedSlotCount,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
