"use client";

import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { consumeRecentMenuTrigger } from "@/components/ui/menu-focus";
import { cn } from "@/lib/utils/cn";

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Responsive bottom sheet (< 768 px, 28 px top radius + grab handle) that presents
 * cleanly as a centered 480 px dialog on >= md viewports (docs/04 §4.8, docs/07 #35).
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  subtitle,
  children,
  footer,
  className,
}: SheetProps) {
  const restoreTargetRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      restoreTargetRef.current = consumeRecentMenuTrigger();
    }
  }, [open]);

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-backdrop transition-opacity duration-fast" />
        <RadixDialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            const target = restoreTargetRef.current;
            restoreTargetRef.current = null;
            if (target && target.isConnected) {
              event.preventDefault();
              target.focus();
            }
          }}
          className={cn(
            "fixed inset-x-0 bottom-0 z-40 flex max-h-[90dvh] flex-col rounded-t-sheet border-t-2 border-x-2 border-swan bg-snow shadow-card focus:outline-none md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:w-[calc(100%-2rem)] md:max-w-[480px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-dialog md:border-2",
            className,
          )}
        >
          {/* Decorative grab handle on mobile bottom sheets */}
          <div className="pt-3 pb-1 md:hidden" aria-hidden="true">
            <div className="mx-auto h-1.5 w-11 rounded-full bg-swan" />
          </div>

          <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-3 md:pt-5">
            <div className="min-w-0 flex-1">
              <RadixDialog.Title className="text-h2 font-extrabold text-eel">
                {title}
              </RadixDialog.Title>
              {subtitle ? <p className="mt-0.5 text-small text-wolf">{subtitle}</p> : null}
            </div>
            <RadixDialog.Close asChild>
              <IconButton label="Close" variant="secondary" shape="circle">
                <X aria-hidden="true" className="size-5" strokeWidth={2.25} />
              </IconButton>
            </RadixDialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-5">
            {children}
          </div>

          {footer ? (
            <div className="border-t-2 border-swan px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-4">
              {footer}
            </div>
          ) : null}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

export { Sheet as BottomSheet };
