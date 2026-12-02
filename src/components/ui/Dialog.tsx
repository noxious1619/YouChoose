"use client";

import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { consumeRecentMenuTrigger } from "@/components/ui/menu-focus";
import { cn } from "@/lib/utils/cn";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  icon?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  showCloseButton?: boolean;
  className?: string;
}

/**
 * Accessible centered modal dialog (max-w 480 px, 24 px radius, card depth) built on Radix Dialog (docs/04 §4.8).
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  icon,
  children,
  footer,
  showCloseButton = true,
  className,
}: DialogProps) {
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
          onCloseAutoFocus={(event) => {
            const target = restoreTargetRef.current;
            restoreTargetRef.current = null;
            if (target && target.isConnected) {
              event.preventDefault();
              target.focus();
            }
          }}
          className={cn(
            "fixed top-1/2 left-1/2 z-40 max-h-[90dvh] w-[calc(100%-2rem)] max-w-[480px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-dialog border-2 border-swan bg-snow p-6 shadow-card focus:outline-none",
            className,
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              {icon ? <div className="shrink-0">{icon}</div> : null}
              <div className="min-w-0 flex-1">
                <RadixDialog.Title className="text-h2 font-extrabold text-eel">
                  {title}
                </RadixDialog.Title>
                {description ? (
                  <RadixDialog.Description className="mt-1.5 text-body text-wolf">
                    {description}
                  </RadixDialog.Description>
                ) : null}
              </div>
            </div>

            {showCloseButton ? (
              <RadixDialog.Close asChild>
                <IconButton label="Close dialog" variant="secondary" shape="circle">
                  <X aria-hidden="true" className="size-5" strokeWidth={2.25} />
                </IconButton>
              </RadixDialog.Close>
            ) : null}
          </div>

          {children ? <div className="mt-4">{children}</div> : null}

          {footer ? (
            <div className="mt-6 flex flex-col gap-2.5 md:flex-row md:justify-end md:gap-3">
              {footer}
            </div>
          ) : null}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
