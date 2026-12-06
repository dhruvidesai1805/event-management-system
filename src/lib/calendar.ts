import { formatInTimeZone } from "date-fns-tz";

/** Monday-first, matching most of the world's calendars. */
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

type Placeable = { startsAt: string; timeZone: string };

export type CalendarDay<T> = {
  key: string;
  date: Date;
  label: number;
  inMonth: boolean;
  isToday: boolean;
  isPast: boolean;
  events: T[];
};

/** Local calendar key, e.g. "2026-12-05". */
export function dateKey(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function gridStart(anchor: Date): Date {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - ((first.getDay() + 6) % 7));
  return start;
}

/**
 * Six weeks covering the month that contains `anchor`.
 * Events are placed on their date *in the event's own time zone*, so a 7 PM
 * London event always sits on the date London attendees see, matching how the
 * rest of the app displays times.
 */
export function buildMonth<T extends Placeable>(anchor: Date, events: T[]): CalendarDay<T>[] {
  const byDay = new Map<string, T[]>();
  for (const e of events) {
    const key = formatInTimeZone(e.startsAt, e.timeZone, "yyyy-MM-dd");
    byDay.set(key, [...(byDay.get(key) ?? []), e]);
  }
  const start = gridStart(anchor);
  const today = dateKey(new Date());

  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    const key = dateKey(date);
    return {
      key,
      date,
      label: date.getDate(),
      inMonth: date.getMonth() === anchor.getMonth(),
      isToday: key === today,
      isPast: key < today,
      events: byDay.get(key) ?? [],
    };
  });
}

/**
 * The [from, to) instants to fetch for a month grid. Padded by a day on each
 * side because events are placed by their own zone's date, which can differ
 * from the viewer's by up to a day.
 */
export function monthGridRange(anchor: Date): { from: string; to: string } {
  const from = gridStart(anchor);
  from.setDate(from.getDate() - 1);
  const to = new Date(from);
  to.setDate(to.getDate() + 44);
  return { from: from.toISOString(), to: to.toISOString() };
}

/** "YYYY-MM" <-> first day of that month. */
export function parseMonthParam(value: string | null): Date | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value ?? "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : null;
}

export function toMonthParam(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
