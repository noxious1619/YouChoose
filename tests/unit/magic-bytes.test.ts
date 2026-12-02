import { describe, expect, it } from "vitest";
import { sniffImageMagicBytes } from "@/lib/image/magic-bytes";

describe("sniffImageMagicBytes (docs/05 §4.2)", () => {
  it("detects valid JPEG, PNG, and WebP signatures regardless of filename/MIME", () => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    expect(sniffImageMagicBytes(jpeg)).toEqual({ mime: "image/jpeg", ext: "jpg" });

    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(sniffImageMagicBytes(png)).toEqual({ mime: "image/png", ext: "png" });

    const webp = Uint8Array.from([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56,
    ]);
    expect(sniffImageMagicBytes(webp)).toEqual({ mime: "image/webp", ext: "webp" });
  });

  it("rejects SVG, GIF, HTML, and truncated byte sequences", () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(sniffImageMagicBytes(svg)).toBeNull();

    const gif = new TextEncoder().encode("GIF89a......");
    expect(sniffImageMagicBytes(gif)).toBeNull();

    const wavRiff = Uint8Array.from([
      0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
    ]);
    expect(sniffImageMagicBytes(wavRiff)).toBeNull();

    expect(sniffImageMagicBytes(Uint8Array.from([0xff, 0xd8]))).toBeNull();
    expect(sniffImageMagicBytes(new Uint8Array(0))).toBeNull();
  });
});
