import { describe, expect, it } from "vitest";

import { collapseWhitespace, displayName, normalize } from "@/lib/domain/normalize";

describe("normalize (docs/03 §3.1)", () => {
  it("matches all spec test vectors", () => {
    expect(normalize("  Tomato  ")).toBe("tomato");
    expect(normalize("TOMATO")).toBe("tomato");
    expect(normalize("Red   Onion")).toBe("red onion");
    expect(normalize("Jalapeño")).toBe("jalapeno");
    expect(normalize("पनीर")).toBe("पनीर");
    expect(normalize("")).toBe("");
    expect(normalize("   \t\n  ")).toBe("");
  });

  it("handles NFKC compatibility normalization and strips Latin combining marks only", () => {
    expect(normalize("ﬁancé  Crème   Brûlée")).toBe("fiance creme brulee");
    // Precomposed and decomposed Devanagari signs remain intact
    expect(normalize("आलू  गोभी")).toBe("आलू गोभी");
    // Full-width ASCII compatibility characters normalize via NFKC
    expect(normalize("Ｔｏｍａｔｏ")).toBe("tomato");
  });
});

describe("collapseWhitespace & displayName (docs/03 §3.1)", () => {
  it("trims and collapses internal whitespace runs", () => {
    expect(collapseWhitespace("   tomato   \t\n  puree  ")).toBe("tomato puree");
    expect(collapseWhitespace("   ")).toBe("");
  });

  it("uppercases only the first character and preserves remaining casing", () => {
    expect(displayName("tomato  puree")).toBe("Tomato puree");
    expect(displayName("  olive OIL ")).toBe("Olive OIL");
    expect(displayName("   ")).toBe("");
  });
});
