"use client";

import { Soup } from "lucide-react";
import { useState } from "react";
import { HUE_STYLES } from "@/components/ui/hue-styles";
import { getDishPlaceholderHue } from "@/lib/domain/placeholder";
import { cn } from "@/lib/utils/cn";

export interface DishImageProps {
  dishId: string;
  dishName: string;
  imageUrl: string | null;
  variant?: "card" | "slot";
  onImageError?: () => void;
  className?: string;
}

/**
 * Renders dish photo (`loading="lazy"`, standard `<img>`) or deterministic pastel `Soup` tile
 * matching docs/04 §5.9 and docs/05 §4.3.
 */
export function DishImage({
  dishId,
  dishName,
  imageUrl,
  variant = "card",
  onImageError,
  className,
}: DishImageProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const hue = HUE_STYLES[getDishPlaceholderHue(dishId)];
  const showImage = Boolean(imageUrl && failedUrl !== imageUrl);

  const containerClasses =
    variant === "slot" ? "size-12 shrink-0 rounded-md" : "aspect-[4/3] w-full rounded-t-[18px]";

  if (showImage && imageUrl) {
    return (
      <div className={cn("overflow-hidden bg-polar", containerClasses, className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={dishName}
          loading="lazy"
          decoding="async"
          onError={() => {
            setFailedUrl(imageUrl);
            onImageError?.();
          }}
          className="size-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex items-center justify-center",
        hue.tintBg,
        hue.inkText,
        containerClasses,
        className,
      )}
    >
      <Soup
        aria-hidden="true"
        className={variant === "slot" ? "size-6" : "size-10"}
        strokeWidth={2.25}
      />
    </div>
  );
}
