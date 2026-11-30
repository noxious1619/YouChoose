const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

export interface ParsedYouTubeUrl {
  videoId: string;
  canonicalUrl: string;
}

/**
 * Extracts and validates an 11-character YouTube video ID from supported URLs
 * (`watch?v=`, `youtu.be/`, `/shorts/`, `/embed/`, `/live/`) per docs/03 §3.2.
 */
export function parseYouTubeUrl(url: string): ParsedYouTubeUrl | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split("/").filter((s) => s.length > 0);
  let id: string | null = null;

  if (host === "youtu.be") {
    id = segments[0] ?? null;
  } else if (YOUTUBE_HOSTS.has(host)) {
    if (parsed.pathname === "/watch") {
      id = parsed.searchParams.get("v");
    } else if (segments[0] === "shorts" || segments[0] === "embed" || segments[0] === "live") {
      id = segments[1] ?? null;
    } else {
      return null;
    }
  } else {
    return null;
  }

  if (id === null || !VIDEO_ID_REGEX.test(id)) {
    return null;
  }

  return {
    videoId: id,
    canonicalUrl: `https://www.youtube.com/watch?v=${id}`,
  };
}

/**
 * Builds the privacy-enhanced YouTube iframe embed URL (docs/03 §3.2).
 */
export function youtubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}`;
}

/**
 * Builds the YouTube video thumbnail image URL for the tap-to-load facade (docs/03 §3.2).
 */
export function youtubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
