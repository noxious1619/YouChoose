import { describe, expect, it } from "vitest";

import { parseYouTubeUrl, youtubeEmbedUrl, youtubeThumbnailUrl } from "@/lib/domain/youtube";

describe("parseYouTubeUrl (docs/03 §3.2)", () => {
  it("matches all spec valid vectors and ignores surrounding whitespace", () => {
    expect(parseYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s")).toEqual({
      videoId: "dQw4w9WgXcQ",
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });

    expect(parseYouTubeUrl("  https://youtu.be/dQw4w9WgXcQ?si=abc  ")).toEqual({
      videoId: "dQw4w9WgXcQ",
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });

    expect(parseYouTubeUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toEqual({
      videoId: "dQw4w9WgXcQ",
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
  });

  it("supports embed, live, mobile, bare youtube.com, and http hosts", () => {
    expect(parseYouTubeUrl("https://www.youtube.com/embed/AbC_123-xyZ")).toEqual({
      videoId: "AbC_123-xyZ",
      canonicalUrl: "https://www.youtube.com/watch?v=AbC_123-xyZ",
    });

    expect(parseYouTubeUrl("https://m.youtube.com/live/AbC_123-xyZ?feature=share")).toEqual({
      videoId: "AbC_123-xyZ",
      canonicalUrl: "https://www.youtube.com/watch?v=AbC_123-xyZ",
    });

    expect(parseYouTubeUrl("http://youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({
      videoId: "dQw4w9WgXcQ",
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
  });

  it("rejects non-YouTube hosts, unsupported schemes, and invalid video IDs", () => {
    expect(parseYouTubeUrl("https://vimeo.com/123")).toBeNull();
    expect(parseYouTubeUrl("https://www.youtube.com/watch?v=short")).toBeNull();
    expect(parseYouTubeUrl("https://evil-youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseYouTubeUrl("javascript:alert(1)")).toBeNull();
    expect(parseYouTubeUrl("ftp://youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseYouTubeUrl("https://www.youtube.com/channel/UC1234567890")).toBeNull();
    expect(parseYouTubeUrl("https://youtu.be/")).toBeNull();
    expect(parseYouTubeUrl("https://youtu.be/tooLongVideoId123")).toBeNull();
    expect(parseYouTubeUrl("not a url")).toBeNull();
  });

  it("builds privacy-enhanced embed and thumbnail URLs", () => {
    expect(youtubeEmbedUrl("dQw4w9WgXcQ")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    );
    expect(youtubeThumbnailUrl("dQw4w9WgXcQ")).toBe(
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    );
  });
});
