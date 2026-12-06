import { describe, expect, it } from "vitest";
import {
  formatEventDateTime,
  isValidTimeZone,
  utcToZonedWallTime,
  zonedWallTimeToUtc,
} from "@/lib/time";

describe("time zone handling", () => {
  it("converts wall-clock time to UTC using the offset in effect on that date (DST)", () => {
    // New York is UTC-4 in July (EDT) and UTC-5 in December (EST).
    expect(zonedWallTimeToUtc("2027-07-10", "18:00", "America/New_York").toISOString()).toBe(
      "2027-07-10T22:00:00.000Z",
    );
    expect(zonedWallTimeToUtc("2027-12-10", "18:00", "America/New_York").toISOString()).toBe(
      "2027-12-10T23:00:00.000Z",
    );
    // India has no DST and a half-hour offset.
    expect(zonedWallTimeToUtc("2027-12-12", "18:00", "Asia/Kolkata").toISOString()).toBe(
      "2027-12-12T12:30:00.000Z",
    );
  });

  it("round-trips UTC back to the original wall-clock time", () => {
    const utc = zonedWallTimeToUtc("2027-03-28", "09:30", "Europe/London");
    expect(utcToZonedWallTime(utc, "Europe/London")).toEqual({ date: "2027-03-28", time: "09:30" });
  });

  it("formats in the event's zone with an abbreviation", () => {
    const utc = new Date("2026-12-12T12:30:00.000Z");
    expect(formatEventDateTime(utc, "Asia/Kolkata")).toBe("Sat, 12 Dec 2026, 6:00 PM IST");
    expect(formatEventDateTime(new Date("2027-07-01T17:00:00Z"), "Europe/London")).toBe(
      "Thu, 1 Jul 2027, 6:00 PM BST",
    );
  });

  it("validates IANA zones, including modern aliases", () => {
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
});
