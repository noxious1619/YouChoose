import type { TagColor } from "@/lib/constants";

export interface HueStyleSet {
  tintBg: string;
  faceBg: string;
  depthBg: string;
  inkText: string;
  onText: string;
  faceBorder: string;
  depthShadow: string;
  depthSmShadow: string;
  chipShadow: string;
}

/**
 * Static Tailwind v4 class mapping for all 8 Tactile Kitchen hues (docs/04 §2, §11).
 * Kept as complete literals so Tailwind JIT generates every utility without raw hex values in TSX.
 */
export const HUE_STYLES: Record<TagColor, HueStyleSet> = {
  leaf: {
    tintBg: "bg-leaf-tint",
    faceBg: "bg-leaf-face",
    depthBg: "bg-leaf-depth",
    inkText: "text-leaf-ink",
    onText: "text-leaf-on",
    faceBorder: "border-leaf-face",
    depthShadow: "shadow-depth-leaf",
    depthSmShadow: "shadow-depth-leaf-sm",
    chipShadow: "shadow-chip-leaf",
  },
  sky: {
    tintBg: "bg-sky-tint",
    faceBg: "bg-sky-face",
    depthBg: "bg-sky-depth",
    inkText: "text-sky-ink",
    onText: "text-sky-on",
    faceBorder: "border-sky-face",
    depthShadow: "shadow-depth-sky",
    depthSmShadow: "shadow-depth-sky-sm",
    chipShadow: "shadow-chip-sky",
  },
  tomato: {
    tintBg: "bg-tomato-tint",
    faceBg: "bg-tomato-face",
    depthBg: "bg-tomato-depth",
    inkText: "text-tomato-ink",
    onText: "text-tomato-on",
    faceBorder: "border-tomato-face",
    depthShadow: "shadow-depth-tomato",
    depthSmShadow: "shadow-depth-tomato-sm",
    chipShadow: "shadow-chip-tomato",
  },
  sun: {
    tintBg: "bg-sun-tint",
    faceBg: "bg-sun-face",
    depthBg: "bg-sun-depth",
    inkText: "text-sun-ink",
    onText: "text-sun-on",
    faceBorder: "border-sun-face",
    depthShadow: "shadow-depth-sun",
    depthSmShadow: "shadow-depth-sun-sm",
    chipShadow: "shadow-chip-sun",
  },
  tangerine: {
    tintBg: "bg-tangerine-tint",
    faceBg: "bg-tangerine-face",
    depthBg: "bg-tangerine-depth",
    inkText: "text-tangerine-ink",
    onText: "text-tangerine-on",
    faceBorder: "border-tangerine-face",
    depthShadow: "shadow-depth-tangerine",
    depthSmShadow: "shadow-depth-tangerine-sm",
    chipShadow: "shadow-chip-tangerine",
  },
  grape: {
    tintBg: "bg-grape-tint",
    faceBg: "bg-grape-face",
    depthBg: "bg-grape-depth",
    inkText: "text-grape-ink",
    onText: "text-grape-on",
    faceBorder: "border-grape-face",
    depthShadow: "shadow-depth-grape",
    depthSmShadow: "shadow-depth-grape-sm",
    chipShadow: "shadow-chip-grape",
  },
  bubblegum: {
    tintBg: "bg-bubblegum-tint",
    faceBg: "bg-bubblegum-face",
    depthBg: "bg-bubblegum-depth",
    inkText: "text-bubblegum-ink",
    onText: "text-bubblegum-on",
    faceBorder: "border-bubblegum-face",
    depthShadow: "shadow-depth-bubblegum",
    depthSmShadow: "shadow-depth-bubblegum-sm",
    chipShadow: "shadow-chip-bubblegum",
  },
  teal: {
    tintBg: "bg-teal-tint",
    faceBg: "bg-teal-face",
    depthBg: "bg-teal-depth",
    inkText: "text-teal-ink",
    onText: "text-teal-on",
    faceBorder: "border-teal-face",
    depthShadow: "shadow-depth-teal",
    depthSmShadow: "shadow-depth-teal-sm",
    chipShadow: "shadow-chip-teal",
  },
};
