import type { User } from "@supabase/supabase-js";
import type { IngredientUnit, PlanTimeframe, TagColor } from "@/lib/constants";
import { addDays, endDate } from "@/lib/domain/dates";
import type {
  AuthProvider,
  DishDTO,
  DishIndexItem,
  DishIngredientDTO,
  DishTagDTO,
  MeDTO,
  PlanDTO,
  PlanDayDTO,
  PlanSlotDTO,
  PlanSlotDishRef,
  PlanSummaryDTO,
  SlotDTO,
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

export interface PlanSummaryDbRow {
  id: string;
  name: string;
  timeframe: PlanTimeframe;
  start_date: string;
  end_date: string | null;
  num_days: number;
  people_count: number;
  updated_at: string;
}

export function mapPlanSummaryToDTO(
  row: PlanSummaryDbRow,
  counts: { filledSlots: number; emptySlots: number },
): PlanSummaryDTO {
  return {
    id: row.id,
    name: row.name,
    timeframe: row.timeframe,
    startDate: row.start_date,
    endDate: row.end_date ?? endDate(row.start_date, row.num_days),
    numDays: row.num_days,
    peopleCount: row.people_count,
    filledSlots: counts.filledSlots,
    emptySlots: counts.emptySlots,
    updatedAt: row.updated_at,
  };
}

export interface PlanDbRow {
  id: string;
  name: string;
  timeframe: PlanTimeframe;
  start_date: string;
  end_date: string | null;
  num_days: number;
  people_count: number;
  template_id: string | null;
  seed: number;
  created_at: string;
  updated_at: string;
}

export interface PlanSlotDbRow {
  id: string;
  day_index: number;
  position: number;
  tag_id: string | null;
  tag_name: string;
  dish_id: string | null;
}

export function mapSlotToDTO(
  row: PlanSlotDbRow,
  tag: TagRef | null,
  dish: PlanSlotDishRef | null,
): SlotDTO {
  return {
    id: row.id,
    dayIndex: row.day_index,
    position: row.position,
    tag,
    // Live tag rename applies whenever tag_id still exists; deleted custom tags fall back to snapshot.
    tagName: tag ? tag.name : row.tag_name,
    dish,
  };
}

export function mapPlanToDTO(row: PlanDbRow, slots: readonly SlotDTO[]): PlanDTO {
  const byDay = new Map<number, PlanSlotDTO[]>();
  for (const slot of slots) {
    const arr = byDay.get(slot.dayIndex) ?? [];
    arr.push({
      id: slot.id,
      position: slot.position,
      tag: slot.tag,
      tagName: slot.tagName,
      dish: slot.dish,
    });
    byDay.set(slot.dayIndex, arr);
  }

  const days: PlanDayDTO[] = [];
  for (let dayIndex = 0; dayIndex < row.num_days; dayIndex += 1) {
    const daySlots = byDay.get(dayIndex) ?? [];
    daySlots.sort((a, b) => a.position - b.position);
    days.push({
      dayIndex,
      date: addDays(row.start_date, dayIndex),
      slots: daySlots,
    });
  }

  return {
    id: row.id,
    name: row.name,
    timeframe: row.timeframe,
    startDate: row.start_date,
    endDate: row.end_date ?? endDate(row.start_date, row.num_days),
    numDays: row.num_days,
    peopleCount: row.people_count,
    templateId: row.template_id,
    seed: row.seed,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    days,
  };
}
