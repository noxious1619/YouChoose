import type { IngredientUnit, PlanTimeframe, TagColor } from "@/lib/constants";

export type ApiErrorCode =
  | "INVALID_JSON"
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "BAD_ORIGIN"
  | "SYSTEM_TAG_IMMUTABLE"
  | "NOT_FOUND"
  | "TAG_NAME_TAKEN"
  | "TAG_IN_USE_BY_TEMPLATE"
  | "TEMPLATE_NAME_TAKEN"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "LIMIT_REACHED"
  | "INVALID_REFERENCE"
  | "NO_DISHES_AVAILABLE"
  | "INTERNAL";

export const API_ERROR_STATUS: Record<ApiErrorCode, number> = {
  INVALID_JSON: 400,
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  BAD_ORIGIN: 403,
  SYSTEM_TAG_IMMUTABLE: 403,
  NOT_FOUND: 404,
  TAG_NAME_TAKEN: 409,
  TAG_IN_USE_BY_TEMPLATE: 409,
  TEMPLATE_NAME_TAKEN: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  LIMIT_REACHED: 422,
  INVALID_REFERENCE: 422,
  NO_DISHES_AVAILABLE: 422,
  INTERNAL: 500,
};

export interface ValidationErrorDetail {
  path: string;
  message: string;
}

export interface ApiErrorPayload {
  code: ApiErrorCode;
  message: string;
  details?: unknown;
}

export interface ApiSuccessEnvelope<T> {
  data: T;
}

export interface ApiErrorEnvelope {
  error: ApiErrorPayload;
}

export type AuthProvider = "email" | "google";

export interface MeDTO {
  id: string;
  email: string;
  displayName: string | null;
  provider: AuthProvider;
}

export interface TagRef {
  id: string;
  name: string;
  color: TagColor;
}

export interface TagDTO extends TagRef {
  isSystem: boolean;
  dishCount?: number;
}

export interface DishTagDTO extends TagRef {
  isSystem: boolean;
}

export interface DishIndexItem {
  id: string;
  name: string;
  imageUrl: string | null;
  tagIds: string[];
  ingredientNames: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DishSearchResult {
  dish: DishIndexItem;
  score: number;
  nameMatchedAll: boolean;
  matchedIngredientNames: string[];
}

export interface DishIngredientDTO {
  id: string;
  name: string;
  quantity: number;
  unit: IngredientUnit;
}

export interface DishDTO {
  id: string;
  name: string;
  instructions: string | null;
  youtubeUrl: string | null;
  youtubeVideoId: string | null;
  imageUrl: string | null;
  tags: DishTagDTO[];
  ingredients: DishIngredientDTO[];
  usage: {
    plannedSlotCount: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface DishSaveIngredientBody {
  name: string;
  quantity: number;
  unit: IngredientUnit;
}

export interface DishSaveBody {
  name: string;
  instructions: string | null;
  youtubeUrl: string | null;
  tagIds: string[];
  ingredients: DishSaveIngredientBody[];
}

export interface IngredientSuggestionDTO {
  name: string;
  nameNormalized: string;
  usageCount: number;
  mostUsedUnit: IngredientUnit;
}

export interface TemplateSlotDTO {
  position: number;
  tag: TagRef;
}

export interface TemplateDTO {
  id: string;
  name: string;
  isDefault: boolean;
  slots: TemplateSlotDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface TemplateSaveBody {
  name: string;
  isDefault: boolean;
  tagIds: string[];
}

export interface PlanSummaryDTO {
  id: string;
  name: string;
  timeframe: PlanTimeframe;
  startDate: string;
  endDate: string;
  numDays: number;
  peopleCount: number;
  filledSlots: number;
  emptySlots: number;
  updatedAt: string;
}

export interface PlanSlotDishRef {
  id: string;
  name: string;
  imageUrl: string | null;
}

export interface PlanSlotDTO {
  id: string;
  position: number;
  tag: TagRef | null;
  tagName: string;
  dish: PlanSlotDishRef | null;
}

export interface SlotDTO extends PlanSlotDTO {
  dayIndex: number;
}

export interface PlanDayDTO {
  dayIndex: number;
  date: string;
  slots: PlanSlotDTO[];
}

export interface PlanDTO {
  id: string;
  name: string;
  timeframe: PlanTimeframe;
  startDate: string;
  endDate: string;
  numDays: number;
  peopleCount: number;
  templateId: string | null;
  seed: number;
  createdAt: string;
  updatedAt: string;
  days: PlanDayDTO[];
}

export type WarningCode = "EMPTY_TAG_POOL" | "SINGLE_DISH_REPEATS";

export interface WarningDTO {
  code: WarningCode;
  tagId: string;
  tagName: string;
  poolSize: number;
  affectedSlots: number;
}

export interface GeneratePlanResponseDTO {
  plan: PlanDTO;
  warnings: WarningDTO[];
}

export type RerollReason = "ONLY_ONE_DISH" | "EMPTY_POOL";

export interface RerollSlotResponseDTO {
  slot: SlotDTO;
  rerolled: boolean;
  reason?: RerollReason;
}

export interface GroceryItemDTO {
  key: string;
  name: string;
  unit: IngredientUnit;
  baseQuantity: number | null;
  quantity: number | null;
  checked: boolean;
}

export interface GroceryStatsDTO {
  itemCount: number;
  dishCount: number;
  filledSlots: number;
  emptySlots: number;
}

export interface AggregateGroceryResult {
  peopleCount: number;
  items: GroceryItemDTO[];
  stats: GroceryStatsDTO;
}

export interface GroceryDTO extends AggregateGroceryResult {
  planId: string;
}

export interface CheckedGroceryKeysDTO {
  keys: string[];
}

export interface ImageUploadResponseDTO {
  imageUrl: string;
}

export interface HealthDTO {
  ok: boolean;
}
