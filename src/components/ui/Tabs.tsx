"use client";

import * as RadixTabs from "@radix-ui/react-tabs";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface TabsProps {
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
  className?: string;
}

export function Tabs({ value, onValueChange, children, className }: TabsProps) {
  return (
    <RadixTabs.Root value={value} onValueChange={onValueChange} className={className}>
      {children}
    </RadixTabs.Root>
  );
}

export function TabsList({
  children,
  className,
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <RadixTabs.List
      aria-label={ariaLabel}
      className={cn(
        "inline-grid w-full grid-flow-col auto-cols-fr items-center gap-1 rounded-lg border-2 border-swan bg-polar p-1 sm:w-auto",
        className,
      )}
    >
      {children}
    </RadixTabs.List>
  );
}

export function TabsTrigger({
  value,
  children,
  className,
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <RadixTabs.Trigger
      value={value}
      className={cn(
        "mb-[3px] inline-flex h-11 min-w-28 items-center justify-center rounded-md border-2 border-transparent px-4 text-button font-extrabold text-eel transition-[background-color,color,box-shadow,border-color] duration-fast ease-press hover:bg-snow/70 focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2 data-[state=active]:border-leaf-depth data-[state=active]:bg-leaf-face data-[state=active]:text-leaf-on data-[state=active]:shadow-depth-leaf-sm",
        className,
      )}
    >
      {children}
    </RadixTabs.Trigger>
  );
}

export function TabsContent({
  value,
  children,
  className,
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <RadixTabs.Content value={value} className={cn("mt-4 focus:outline-none", className)}>
      {children}
    </RadixTabs.Content>
  );
}
