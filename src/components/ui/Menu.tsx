"use client";

import * as RadixMenu from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";
import { recordActiveMenuTrigger, setActiveMenuTrigger } from "@/components/ui/menu-focus";
import { cn } from "@/lib/utils/cn";

export interface MenuProps {
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "center" | "end";
}

export function Menu({ trigger, children, align = "end" }: MenuProps) {
  return (
    <RadixMenu.Root>
      <RadixMenu.Trigger
        asChild
        onPointerDown={(event) => {
          setActiveMenuTrigger(event.currentTarget);
        }}
        onKeyDown={(event) => {
          setActiveMenuTrigger(event.currentTarget);
        }}
      >
        {trigger}
      </RadixMenu.Trigger>
      <RadixMenu.Portal>
        <RadixMenu.Content
          align={align}
          sideOffset={8}
          className="z-30 min-w-48 rounded-xl border-2 border-swan bg-snow p-1.5 shadow-card focus:outline-none"
        >
          {children}
        </RadixMenu.Content>
      </RadixMenu.Portal>
    </RadixMenu.Root>
  );
}

export interface MenuItemProps {
  onSelect: () => void;
  icon?: ReactNode;
  destructive?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

export function MenuItem({
  onSelect,
  icon,
  destructive = false,
  disabled = false,
  children,
}: MenuItemProps) {
  return (
    <RadixMenu.Item
      disabled={disabled}
      onSelect={() => {
        recordActiveMenuTrigger();
        onSelect();
      }}
      className={cn(
        "flex min-h-11 cursor-pointer select-none items-center gap-2.5 rounded-md px-3 py-2 text-body font-bold outline-none transition-colors duration-instant data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
        destructive ? "text-tomato-ink focus:bg-tomato-tint" : "text-eel focus:bg-polar",
      )}
    >
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span>{children}</span>
    </RadixMenu.Item>
  );
}

export function MenuSeparator() {
  return <RadixMenu.Separator className="my-1 h-0.5 bg-swan" />;
}
