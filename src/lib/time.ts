import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

let zoneSet: Set<string> | null = null;

function getZoneSet(): Set<string> {
  if (!zoneSet) {
    // "UTC" is not always part of supportedValuesOf, but it is a valid zone.
    zoneSet = new Set([...Intl.supportedValuesOf("timeZone"), "UTC"]);
  }
  return zoneSet;
}

// ICU still lists some zones under their legacy names. Show the current IANA
// names in pickers; both spellings validate because Intl treats them as aliases.
const MODERN_NAMES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Rangoon": "Asia/Yangon",
  "Europe/Kiev": "Europe/Kyiv",
  "America/Godthab": "America/Nuuk",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "Pacific/Enderbury": "Pacific/Kanton",
};

export function listTimeZones(): string[] {
  return [...getZoneSet()].map((z) => MODERN_NAMES[z] ?? z).sort();
}

/**
 * A zone is valid when Intl accepts it and its canonical form is one of
 * Intl.supportedValuesOf("timeZone"). Canonicalizing first means aliases such
 * as "Asia/Kolkata" (listed by ICU as "Asia/Calcutta") are accepted too.
 */
export function isValidTimeZone(zone: unknown): zone is string {
  if (typeof zone !== "string" || zone.length === 0 || zone.length > 64) return false;
  try {
    const canonical = new Intl.DateTimeFormat("en-US", { timeZone: zone }).resolvedOptions()
      .timeZone;
    return getZoneSet().has(canonical) || getZoneSet().has(zone);
  } catch {
    return false;
  }
}

/** The browser's zone if it is one we accept, otherwise UTC. */
export function getBrowserTimeZone(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!isValidTimeZone(zone)) return "UTC";
  return MODERN_NAMES[zone] ?? zone;
}

/**
 * Converts a wall-clock date + time in an IANA zone into a UTC instant.
 *
 * Why fromZonedTime: it resolves the zone's offset *for that specific date*,
 * so DST transitions are handled (e.g. 18:00 in New York is 22:00Z in summer
 * but 23:00Z in winter). Building a Date from the strings directly would use
 * the server's zone and silently store the wrong instant.
 */
export function zonedWallTimeToUtc(date: string, time: string, timeZone: string): Date {
  return fromZonedTime(`${date}T${time}:00`, timeZone);
}

/** Inverse of zonedWallTimeToUtc, used to prefill the edit form. */
export function utcToZonedWallTime(instant: Date | string, timeZone: string) {
  const d = typeof instant === "string" ? new Date(instant) : instant;
  return {
    date: formatInTimeZone(d, timeZone, "yyyy-MM-dd"),
    time: formatInTimeZone(d, timeZone, "HH:mm"),
  };
}

/**
 * Short zone abbreviation such as "IST", "EST" or "BST".
 *
 * Intl only knows friendly abbreviations for some zone/locale pairs (en-US
 * renders Asia/Kolkata as "GMT+5:30"), so try a few English locales and keep
 * the first non-offset answer, falling back to the GMT offset.
 */
export function zoneAbbreviation(instant: Date, timeZone: string): string {
  const locales = ["en-US", "en-GB", "en-IN", "en-AU"];
  let fallback = "";
  for (const locale of locales) {
    const part = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: "short" })
      .formatToParts(instant)
      .find((p) => p.type === "timeZoneName")?.value;
    if (!part) continue;
    if (!fallback) fallback = part;
    if (!/^(GMT|UTC)[+-−]/.test(part)) return part;
  }
  return fallback || timeZone;
}

/** e.g. "Sat, 12 Dec 2026, 6:00 PM IST" */
export function formatEventDateTime(instant: Date | string, timeZone: string): string {
  const d = typeof instant === "string" ? new Date(instant) : instant;
  return `${formatInTimeZone(d, timeZone, "EEE, d MMM yyyy, h:mm a")} ${zoneAbbreviation(d, timeZone)}`;
}

/** Date and time on separate lines, e.g. { date: "Wed, 16 Dec 2026", time: "6:00 PM IST" }. */
export function formatEventDateLines(instant: Date | string, timeZone: string) {
  const d = typeof instant === "string" ? new Date(instant) : instant;
  return {
    date: formatInTimeZone(d, timeZone, "EEE, d MMM yyyy"),
    time: `${formatInTimeZone(d, timeZone, "h:mm a")} ${zoneAbbreviation(d, timeZone)}`,
  };
}

export function formatEventParts(instant: Date | string, timeZone: string) {
  const d = typeof instant === "string" ? new Date(instant) : instant;
  return {
    month: formatInTimeZone(d, timeZone, "MMM"),
    day: formatInTimeZone(d, timeZone, "d"),
    weekday: formatInTimeZone(d, timeZone, "EEE"),
    time: `${formatInTimeZone(d, timeZone, "h:mm a")} ${zoneAbbreviation(d, timeZone)}`,
  };
}

/** True when the two zones show a different wall-clock time for the instant. */
export function zonesDiffer(instant: Date | string, a: string, b: string): boolean {
  const d = typeof instant === "string" ? new Date(instant) : instant;
  const fmt = "yyyy-MM-dd HH:mm";
  return formatInTimeZone(d, a, fmt) !== formatInTimeZone(d, b, fmt);
}
