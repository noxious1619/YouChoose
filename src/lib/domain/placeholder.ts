export const PLACEHOLDER_HUES = ["leaf", "sky", "sun", "tangerine", "grape", "bubblegum"] as const;

export type PlaceholderHue = (typeof PLACEHOLDER_HUES)[number];

/**
 * Deterministic placeholder color hue for dishes without a photo (docs/04 §5.9).
 * Computes sum of UTF-16 code units of `dishId` mod 6 so the same dish renders identically everywhere.
 */
export function getDishPlaceholderHue(dishId: string): PlaceholderHue {
  let sum = 0;
  for (let i = 0; i < dishId.length; i += 1) {
    sum += dishId.charCodeAt(i);
  }
  return PLACEHOLDER_HUES[sum % PLACEHOLDER_HUES.length] ?? "leaf";
}
