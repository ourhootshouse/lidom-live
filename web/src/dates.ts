import type { Language } from "./types";

function localeFor(language: Language): string {
  return language === "en" ? "en-US" : "es-DO";
}

/** User-facing slate day follows Eastern Time, matching the requested web date strip. */
export const SLATE_TIME_ZONE = "America/New_York";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string | null | undefined): value is string {
  return typeof value === "string" && ISO_DATE.test(value);
}

export function isValidCalendarDate(value: string | null | undefined): value is string {
  if (!isIsoDate(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function calendarDaySpan(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

function zonedParts(date: Date, timeZone: string): { year: number; month: number; day: number; weekday: number } {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  });
  const parts = formatter.formatToParts(date);
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    year: Number(lookup.year),
    month: Number(lookup.month),
    day: Number(lookup.day),
    weekday: weekdayMap[lookup.weekday ?? "Sun"] ?? 0,
  };
}

export function isoDayInZone(date: Date, timeZone = SLATE_TIME_ZONE): string {
  const parts = zonedParts(date, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function todayIso(timeZone = SLATE_TIME_ZONE): string {
  return isoDayInZone(new Date(), timeZone);
}

export function addDaysIso(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, "0")}-${String(utc.getUTCDate()).padStart(2, "0")}`;
}

export function weekdayIndex(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function parseIsoDateTime(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function localTime(iso: string, language: Language): string {
  const date = parseIsoDateTime(iso);
  if (!date) return iso;
  return new Intl.DateTimeFormat(localeFor(language), {
    timeZone: SLATE_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function mediumDate(isoDay: string, language: Language): string {
  if (!isValidCalendarDate(isoDay)) return isoDay;
  const date = new Date(`${isoDay}T12:00:00Z`);
  return new Intl.DateTimeFormat(localeFor(language), {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function fullDate(isoDay: string, language: Language): string {
  if (!isValidCalendarDate(isoDay)) return isoDay;
  const date = new Date(`${isoDay}T12:00:00Z`);
  return new Intl.DateTimeFormat(localeFor(language), {
    timeZone: "UTC",
    dateStyle: "full",
  }).format(date);
}

export function monthTitle(year: number, monthIndex: number, language: Language): string {
  const date = new Date(Date.UTC(year, monthIndex, 1));
  return new Intl.DateTimeFormat(localeFor(language), {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function dateStrip(selected: string, today: string): string[] {
  const selectedOffset = calendarDaySpan(today, selected);
  const startOffset = Math.min(-7, selectedOffset - 3);
  const endOffset = Math.max(10, selectedOffset + 3);
  const days: string[] = [];
  for (let offset = startOffset; offset <= endOffset; offset += 1) {
    days.push(addDaysIso(today, offset));
  }
  return days;
}

export function clampScheduleWindow(startDate: string, endDate: string, maxSpan = 45): { startDate: string; endDate: string } {
  if (!isValidCalendarDate(startDate) || !isValidCalendarDate(endDate)) {
    throw new Error("Invalid schedule dates");
  }
  let start = startDate;
  let end = endDate;
  if (calendarDaySpan(start, end) < 0) {
    [start, end] = [end, start];
  }
  if (calendarDaySpan(start, end) > maxSpan) {
    end = addDaysIso(start, maxSpan);
  }
  return { startDate: start, endDate: end };
}
