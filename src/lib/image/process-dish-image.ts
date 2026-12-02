import { LIMITS } from "@/lib/constants";
import { sniffImageMagicBytes } from "@/lib/image/magic-bytes";

export class DishImageProcessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DishImageProcessError";
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

async function decodeOrientedBitmap(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return createImageBitmap(file);
  }
}

/**
 * Browser pre-processor per docs/05 §4.1 and AC-IMG-01:
 * - Rejects raw files > 15 MB or non-JPEG/PNG/WebP signatures immediately
 * - Applies EXIF orientation, scales longest edge to <= 1200 px (never upscales)
 * - Encodes WebP at 0.80 (falling back to JPEG 0.82 if WebP encoding isn't supported)
 * - Re-encodes once at 0.60 if > 2 MB, enforcing stored <= 2 MB cap and stripping EXIF metadata
 */
export async function processDishImage(file: File): Promise<File> {
  if (file.size === 0) {
    throw new DishImageProcessError("That photo can't be used. Choose a JPEG, PNG or WebP image.");
  }

  if (file.size > LIMITS.PHOTO_RAW_MAX_BYTES) {
    throw new DishImageProcessError("That photo is too large. Choose an image under 15 MB.");
  }

  const headBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!sniffImageMagicBytes(headBytes)) {
    throw new DishImageProcessError("That photo can't be used. Choose a JPEG, PNG or WebP image.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await decodeOrientedBitmap(file);
  } catch {
    throw new DishImageProcessError("That photo can't be used. Choose a JPEG, PNG or WebP image.");
  }

  try {
    const longestEdge = Math.max(bitmap.width, bitmap.height);
    if (longestEdge === 0) {
      throw new DishImageProcessError(
        "That photo can't be used. Choose a JPEG, PNG or WebP image.",
      );
    }

    const scale = Math.min(1, LIMITS.PHOTO_MAX_EDGE_PX / longestEdge);
    const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
    const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new DishImageProcessError("Unable to prepare this photo in your browser.");
    }

    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);

    let encodedMime: "image/webp" | "image/jpeg" = "image/webp";
    let blob = await canvasToBlob(canvas, "image/webp", 0.8);

    if (!blob || blob.type !== "image/webp") {
      encodedMime = "image/jpeg";
      blob = await canvasToBlob(canvas, "image/jpeg", 0.82);
    }

    if (blob && blob.size > LIMITS.PHOTO_STORED_MAX_BYTES) {
      blob = await canvasToBlob(canvas, encodedMime, 0.6);
    }

    if (!blob || blob.size === 0) {
      throw new DishImageProcessError("Unable to process this photo. Try another image.");
    }

    if (blob.size > LIMITS.PHOTO_STORED_MAX_BYTES) {
      throw new DishImageProcessError(
        "That photo is still over 2 MB after resizing. Try another image.",
      );
    }

    const ext = encodedMime === "image/webp" ? "webp" : "jpg";
    return new File([blob], `dish-photo.${ext}`, { type: encodedMime });
  } finally {
    bitmap.close();
  }
}
