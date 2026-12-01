"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  ChevronRight,
  LayoutTemplate,
  LogOut,
  MoreHorizontal,
  Settings,
  ShoppingBasket,
  Tags,
  User,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/Menu";
import { Sheet } from "@/components/ui/Sheet";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import type { MeDTO } from "@/types/api";

interface NavDestination {
  label: string;
  href: string;
  icon: typeof UtensilsCrossed;
  inBottomNav: boolean;
  moreSubtitle?: string;
}

const NAV_DESTINATIONS: readonly NavDestination[] = [
  { label: "Dishes", href: "/dishes", icon: UtensilsCrossed, inBottomNav: true },
  { label: "Plans", href: "/plans", icon: CalendarDays, inBottomNav: true },
  { label: "Groceries", href: "/groceries", icon: ShoppingBasket, inBottomNav: true },
  {
    label: "Templates",
    href: "/templates",
    icon: LayoutTemplate,
    inBottomNav: false,
    moreSubtitle: "Configure daily slot structures",
  },
  {
    label: "Tags",
    href: "/tags",
    icon: Tags,
    inBottomNav: false,
    moreSubtitle: "Custom tags & dish organization",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    inBottomNav: false,
    moreSubtitle: "Profile, password reset & account",
  },
] as const;

function isRouteActive(pathname: string, href: string): boolean {
  // Per docs/04 §6.1: /plans/[id]/groceries stays highlighted on Plans, not Groceries shortcut.
  return pathname === href || pathname.startsWith(`${href}/`);
}

export interface AppShellProps {
  initialUser: MeDTO;
  children: ReactNode;
}

/**
 * Responsive authenticated shell matching docs/04 §6:
 * - >= 1024 px: 248 px sidebar with custom lockup & bottom user chip
 * - 768–1023 px: 88 px icon rail with compact custom mark
 * - < 768 px: 64 px + safe-area bottom nav (`Dishes · Plans · Groceries · More`) + tactile More sheet
 */
export function AppShell({ initialUser, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [moreOpen, setMoreOpen] = useState(false);

  const bottomNavItems = NAV_DESTINATIONS.filter((item) => item.inBottomNav);
  const moreSheetItems = NAV_DESTINATIONS.filter((item) => !item.inBottomNav);
  const moreIsActive = moreSheetItems.some((item) => isRouteActive(pathname, item.href));

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    queryClient.clear();
    setMoreOpen(false);
    router.replace("/login");
    router.refresh();
  }

  const userLabel = initialUser.displayName || initialUser.email;

  return (
    <div className="flex min-h-dvh w-full bg-snow text-eel">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-lg border-2 border-sky-ink bg-snow px-4 py-2 font-bold text-sky-ink focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>

      {/* Desktop 248 px left sidebar (>= 1024 px) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-[248px] lg:flex-col lg:border-r-2 lg:border-swan lg:bg-snow lg:p-4">
        <Link
          href="/"
          className="mb-6 inline-flex items-center rounded-lg px-2 py-1.5 focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
        >
          <BrandLogo variant="lockup" size="md" />
        </Link>

        <nav aria-label="Main navigation" className="flex-1 space-y-1.5">
          {NAV_DESTINATIONS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-12 items-center gap-3 rounded-lg px-3.5 text-button font-extrabold transition-colors duration-instant focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2",
                  active
                    ? "border-2 border-leaf-face bg-leaf-tint text-leaf-ink shadow-chip-leaf"
                    : "border-2 border-transparent text-eel hover:bg-polar",
                )}
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="pt-4">
          <Menu
            align="start"
            trigger={
              <button
                type="button"
                className="flex min-h-12 w-full items-center gap-2.5 rounded-lg border-2 border-swan bg-polar px-3 py-2 text-left transition-colors duration-instant hover:border-disabled-depth focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
              >
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-leaf-tint text-leaf-ink">
                  <User aria-hidden="true" className="size-4" strokeWidth={2.25} />
                </span>
                <span className="min-w-0 flex-1 truncate text-small font-bold text-eel">
                  {userLabel}
                </span>
              </button>
            }
          >
            <MenuItem
              icon={<Settings aria-hidden="true" className="size-4" strokeWidth={2.25} />}
              onSelect={() => router.push("/settings")}
            >
              Settings
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              destructive
              icon={<LogOut aria-hidden="true" className="size-4" strokeWidth={2.25} />}
              onSelect={() => {
                void handleSignOut();
              }}
            >
              Sign out
            </MenuItem>
          </Menu>
        </div>
      </aside>

      {/* Tablet 88 px icon rail (768–1023 px) */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-20 md:flex md:w-[88px] md:flex-col md:items-center md:border-r-2 md:border-swan md:bg-snow md:px-2 md:py-4 lg:hidden">
        <Link
          href="/"
          className="mb-5 inline-flex items-center justify-center rounded-lg p-1 focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
        >
          <BrandLogo variant="mark" size="md" />
        </Link>

        <nav aria-label="Main navigation" className="flex flex-1 flex-col items-center gap-2">
          {NAV_DESTINATIONS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 w-16 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-center transition-colors duration-instant focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2",
                  active
                    ? "border-2 border-leaf-face bg-leaf-tint text-leaf-ink"
                    : "border-2 border-transparent text-wolf hover:bg-polar hover:text-eel",
                )}
              >
                <Icon aria-hidden="true" className="size-5" strokeWidth={2.25} />
                <span className="text-caption leading-none">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <Menu
          align="start"
          trigger={
            <button
              type="button"
              aria-label="Account menu"
              className="inline-flex size-11 items-center justify-center rounded-full border-2 border-swan bg-polar text-eel hover:border-disabled-depth focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
            >
              <User aria-hidden="true" className="size-5" strokeWidth={2.25} />
            </button>
          }
        >
          <MenuItem
            icon={<Settings aria-hidden="true" className="size-4" strokeWidth={2.25} />}
            onSelect={() => router.push("/settings")}
          >
            Settings
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            destructive
            icon={<LogOut aria-hidden="true" className="size-4" strokeWidth={2.25} />}
            onSelect={() => {
              void handleSignOut();
            }}
          >
            Sign out
          </MenuItem>
        </Menu>
      </aside>

      {/* Main content region */}
      <main
        id="main-content"
        className="w-full flex-1 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pl-[88px] md:pb-8 lg:pl-[248px]"
      >
        <div className="mx-auto w-full max-w-[1100px] px-4 py-5 sm:px-6 md:px-6 md:py-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>

      {/* Mobile bottom nav (< 768 px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-swan bg-snow px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2",
                  active ? "text-leaf-ink" : "text-wolf",
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-instant",
                    active ? "bg-leaf-tint text-leaf-ink" : "bg-transparent",
                  )}
                >
                  <Icon aria-hidden="true" className="size-5" strokeWidth={2.25} />
                </span>
                <span className="text-caption leading-tight">{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            aria-label="More destinations"
            className={cn(
              "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2",
              moreIsActive ? "text-leaf-ink" : "text-wolf",
            )}
          >
            <span
              className={cn(
                "inline-flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-instant",
                moreIsActive ? "bg-leaf-tint text-leaf-ink" : "bg-transparent",
              )}
            >
              <MoreHorizontal aria-hidden="true" className="size-5" strokeWidth={2.25} />
            </span>
            <span className="text-caption leading-tight">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More bottom sheet (Templates · Tags · Settings · Sign out per docs/04 §6.2 & docs/07 #18) */}
      <Sheet
        open={moreOpen}
        onOpenChange={setMoreOpen}
        title="More"
        subtitle="Manage templates, tags, and account settings"
      >
        <div className="space-y-3">
          {moreSheetItems.map((item, idx) => {
            const Icon = item.icon;
            const tileTone =
              idx === 0
                ? "bg-sky-tint text-sky-ink border-sky-face"
                : idx === 1
                  ? "bg-sun-tint text-sun-ink border-sun-face"
                  : "bg-polar text-eel border-swan";
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                className="flex min-h-16 items-center gap-3.5 rounded-xl border-2 border-swan bg-snow p-3.5 shadow-card transition-[transform,box-shadow,border-color] duration-instant ease-press hover:border-disabled-depth active:translate-y-[2px] active:shadow-card-pressed focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex size-11 shrink-0 items-center justify-center rounded-lg border-2",
                    tileTone,
                  )}
                >
                  <Icon aria-hidden="true" className="size-5" strokeWidth={2.25} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-extrabold text-eel">{item.label}</span>
                  {item.moreSubtitle ? (
                    <span className="block text-small text-wolf">{item.moreSubtitle}</span>
                  ) : null}
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-5 shrink-0 text-wolf"
                  strokeWidth={2.25}
                />
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => {
              void handleSignOut();
            }}
            className="flex min-h-14 w-full items-center gap-3.5 rounded-xl border-2 border-swan bg-snow px-4 py-3 text-left text-body font-extrabold text-tomato-ink shadow-card transition-[transform,box-shadow,background-color] duration-instant ease-press hover:bg-tomato-tint/40 active:translate-y-[2px] active:shadow-card-pressed focus-visible:outline-3 focus-visible:outline-sky-ink focus-visible:outline-offset-2"
          >
            <LogOut aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
            <span>Sign out</span>
          </button>
        </div>
      </Sheet>
    </div>
  );
}
