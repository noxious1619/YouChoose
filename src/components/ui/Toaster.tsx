"use client";

import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { Toaster as SonnerToaster, toast as sonnerToast } from "sonner";

/**
 * Tactile Kitchen toast container (`docs/04 §4.8`):
 * bottom-center above bottom nav on mobile, top-right on desktop.
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      mobileOffset={{ bottom: 80, left: 16, right: 16 }}
      duration={4000}
      toastOptions={{
        classNames: {
          toast:
            "rounded-lg border-2 border-swan bg-snow px-4 py-3 text-body font-bold text-eel shadow-card font-sans",
          title: "font-extrabold text-eel",
          description: "text-small text-wolf font-semibold",
        },
      }}
      icons={{
        success: (
          <CheckCircle2 aria-hidden="true" className="size-6 text-leaf-ink" strokeWidth={2.25} />
        ),
        error: (
          <AlertCircle aria-hidden="true" className="size-6 text-tomato-ink" strokeWidth={2.25} />
        ),
        info: <Info aria-hidden="true" className="size-6 text-sky-ink" strokeWidth={2.25} />,
      }}
    />
  );
}

export const toast = {
  success: (message: string) => sonnerToast.success(message, { duration: 4000 }),
  info: (message: string) => sonnerToast.info(message, { duration: 4000 }),
  error: (message: string) => sonnerToast.error(message, { duration: 6000 }),
};
