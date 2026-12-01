"use client";

import { ExternalLink, Play } from "lucide-react";
import { useState } from "react";
import { youtubeEmbedUrl, youtubeThumbnailUrl } from "@/lib/domain/youtube";
import { cn } from "@/lib/utils/cn";

export interface YouTubeFacadeProps {
  videoId: string;
  canonicalUrl: string;
  dishName: string;
  className?: string;
}

/**
 * Tap-to-load 16:9 YouTube thumbnail swapping cleanly to privacy-enhanced
 * `youtube-nocookie.com` iframe on demand (docs/04 §5.10, docs/05 §6.1).
 */
export function YouTubeFacade({ videoId, canonicalUrl, dishName, className }: YouTubeFacadeProps) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className={cn("space-y-2.5", className)}>
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border-2 border-swan bg-polar">
        {playing ? (
          <iframe
            src={`${youtubeEmbedUrl(videoId)}?autoplay=1`}
            title={`${dishName} video`}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="size-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Play ${dishName} video on YouTube`}
            className="group relative flex size-full items-center justify-center focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={youtubeThumbnailUrl(videoId)}
              alt={`${dishName} video thumbnail`}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-base group-hover:scale-[1.02]"
            />
            <span className="absolute inline-flex size-16 items-center justify-center rounded-full border-2 border-leaf-depth bg-leaf-face text-leaf-on shadow-depth-leaf transition-transform duration-instant ease-press group-active:translate-y-[4px] group-active:shadow-none">
              <Play aria-hidden="true" className="ml-0.5 size-7 fill-current" strokeWidth={2.25} />
            </span>
          </button>
        )}
      </div>

      <a
        href={canonicalUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-small font-bold text-sky-ink hover:underline focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
      >
        <span>Open on YouTube</span>
        <ExternalLink aria-hidden="true" className="size-4" strokeWidth={2.25} />
      </a>
    </div>
  );
}
