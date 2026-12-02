import { AppError } from "@/lib/api/errors";
import { noContent, ok } from "@/lib/api/response";
import { parseUuidParam, withAuth } from "@/lib/api/with-auth";
import { deleteDishImage, uploadDishImage } from "@/lib/services/dishes.service";

export const dynamic = "force-dynamic";

export const PUT = withAuth<{ id: string }>(
  { route: "PUT /api/v1/dishes/[id]/image" },
  async ({ request, supabase, user }, params) => {
    const dishId = parseUuidParam(params.id);

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      throw new AppError("VALIDATION_ERROR", "Upload must be multipart/form-data.");
    }

    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      throw new AppError("VALIDATION_ERROR", "Missing image file field.", [
        { path: "file", message: "Choose a photo file to upload." },
      ]);
    }

    const uploaded = await uploadDishImage(supabase, user.id, dishId, fileEntry);
    return ok(uploaded);
  },
);

export const DELETE = withAuth<{ id: string }>(
  { route: "DELETE /api/v1/dishes/[id]/image" },
  async ({ supabase, user }, params) => {
    const dishId = parseUuidParam(params.id);
    await deleteDishImage(supabase, user.id, dishId);
    return noContent();
  },
);
