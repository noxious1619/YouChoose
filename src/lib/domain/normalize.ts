/**
 * Collapses runs of whitespace and trims leading/trailing whitespace.
 */
export function collapseWhitespace(input: string): string {
  return String(input).trim().replace(/\s+/g, " ");
}

/**
 * Canonical name normalizer used for ingredient identity (NN-07), search,
 * tag/template uniqueness, and *_normalized DB columns (docs/03 §3.1).
 * Strips Latin combining diacritics (U+0300..U+036F) while preserving non-Latin scripts.
 */
export function normalize(input: string): string {
  const collapsed = collapseWhitespace(String(input).normalize("NFKC"));
  if (collapsed.length === 0) return "";
  return collapsed
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC");
}

/**
 * Trims, collapses internal whitespace, and uppercases only the first character
 * while keeping the remainder as typed (docs/03 §3.1).
 */
export function displayName(raw: string): string {
  const collapsed = collapseWhitespace(raw);
  if (collapsed.length === 0) return "";
  const [first, ...rest] = Array.from(collapsed);
  if (first === undefined) return "";
  return first.toLocaleUpperCase("en") + rest.join("");
}
