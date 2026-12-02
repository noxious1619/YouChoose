import type { PlanTimeframe } from "@/lib/constants";

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function parseDateParts(dateString: string): { year: number; month: number; day: number } | null {
  const match = DATE_REGEX.exec(dateString);
  if (match === null) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function formatIsoUtc(utc: Date): string {
  const y = String(utc.getUTCFullYear()).padStart(4, "0");
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Checks whether a string is a valid proleptic calendar date in YYYY-MM-DD format.
 */
export function isValidCalendarDate(dateString: string): boolean {
  return parseDateParts(dateString) !== null;
}

/**
 * Pure calendar arithmetic on YYYY-MM-DD strings without local timezone drift (docs/03 §3.5).
 */
export function addDays(dateString: string, n: number): string {
  const parts = parseDateParts(dateString);
  if (parts === null) {
    throw new Error(`Invalid YYYY-MM-DD date: ${dateString}`);
  }
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + n));
  return formatIsoUtc(utc);
}

/**
 * Computes the inclusive last day of a plan starting at `startDate` (docs/03 §3.5).
 */
export function endDate(startDate: string, numDays: number): string {
  return addDays(startDate, numDays - 1);
}

/**
 * Formats a YYYY-MM-DD string as short day + English month, e.g. "1 Dec" (docs/03 §8).
 */
export function formatShortDate(dateString: string): string {
  const parts = parseDateParts(dateString);
  if (parts === null) {
    throw new Error(`Invalid YYYY-MM-DD date: ${dateString}`);
  }
  const monthLabel = MONTHS[parts.month - 1];
  if (monthLabel === undefined) {
    throw new Error(`Invalid month index: ${parts.month}`);
  }
  return `${parts.day} ${monthLabel}`;
}

/**
 * Formats a YYYY-MM-DD string as short weekday + day + English month, e.g. "Mon 1 Dec" (docs/03 §3.5).
 */
export function formatDayLabel(dateString: string): string {
  const parts = parseDateParts(dateString);
  if (parts === null) {
    throw new Error(`Invalid YYYY-MM-DD date: ${dateString}`);
  }
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const weekday = WEEKDAYS[utc.getUTCDay()];
  const monthLabel = MONTHS[parts.month - 1];
  if (weekday === undefined || monthLabel === undefined) {
    throw new Error(`Invalid date components for: ${dateString}`);
  }
  return `${weekday} ${parts.day} ${monthLabel}`;
}

/**
 * Derives the default plan name from timeframe and start date, capped at 60 chars (docs/03 §8).
 */
export function autoName(timeframe: PlanTimeframe, startDate: string): string {
  const short = formatShortDate(startDate);
  const raw =
    timeframe === "day"
      ? `Meals for ${short}`
      : timeframe === "week"
        ? `Week of ${short}`
        : `30 days from ${short}`;
  return raw.slice(0, 60);
}

/**
 * Formats a `Date` in the caller's local calendar timezone as `YYYY-MM-DD` (docs/03 §8).
 */
export function formatLocalCalendarDate(date: Date = new Date()): string {
  const y = String(date.getFullYear()).padStart(4, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Formats an inclusive plan range ("1 Dec" for single-day, "1 Dec – 7 Dec" for multi-day).
 */
export function formatDateRangeLabel(startDate: string, endDate: string): string {
  const startLabel = formatShortDate(startDate);
  if (startDate === endDate) {
    return startLabel;
  }
  return `${startLabel} – ${formatShortDate(endDate)}`;
}
