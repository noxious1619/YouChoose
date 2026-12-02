const MENU_TRIGGER_TTL_MS = 250;

let activeMenuTrigger: HTMLElement | null = null;
let pendingMenuTrigger: { element: HTMLElement; recordedAt: number } | null = null;

/**
 * Remembers the `<Menu>` trigger DOM element when interacted with, then transfers it
 * into a short-lived pending slot when a `<MenuItem>` activates so any modal opened
 * from a `⋯` menu restores focus cleanly on `Esc` or close.
 */
export function setActiveMenuTrigger(element: HTMLElement | null): void {
  activeMenuTrigger = element;
}

export function recordActiveMenuTrigger(): void {
  if (activeMenuTrigger && activeMenuTrigger.isConnected) {
    pendingMenuTrigger = { element: activeMenuTrigger, recordedAt: Date.now() };
    return;
  }
  if (typeof document !== "undefined") {
    const fallback = document.querySelector<HTMLElement>(
      'button[aria-haspopup="menu"][aria-expanded="true"]',
    );
    if (fallback) {
      pendingMenuTrigger = { element: fallback, recordedAt: Date.now() };
    }
  }
}

export function consumeRecentMenuTrigger(): HTMLElement | null {
  const current = pendingMenuTrigger;
  pendingMenuTrigger = null;
  if (!current) return null;
  if (Date.now() - current.recordedAt > MENU_TRIGGER_TTL_MS) return null;
  return current.element.isConnected ? current.element : null;
}
