import { describe, expect, it } from "vitest";
import { register } from "@/services/registrationService";
import {
  activeCount,
  createEvent,
  createUser,
  createUsers,
  outcome,
  registeredCountOf,
} from "./helpers";

const ITERATIONS = 5;

describe("concurrency", () => {
  for (let i = 1; i <= ITERATIONS; i++) {
    it(`capacity 1, 20 attendees at once: exactly one wins (run ${i})`, async () => {
      const organizer = await createUser("organizer");
      const attendees = await createUsers("attendee", 20);
      const event = await createEvent(organizer, { capacity: 1 });

      const results = await Promise.all(attendees.map((a) => outcome(register(a, event._id))));

      const failures = results.filter((r) => !r.ok);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(failures).toHaveLength(19);
      expect(failures.every((r) => !r.ok && r.code === "EVENT_FULL")).toBe(true);
      expect(await registeredCountOf(event._id)).toBe(1);
      expect(await activeCount(event._id)).toBe(1);
    });

    it(`capacity 5, 30 attendees at once: exactly five win (run ${i})`, async () => {
      const organizer = await createUser("organizer");
      const attendees = await createUsers("attendee", 30);
      const event = await createEvent(organizer, { capacity: 5 });

      const results = await Promise.all(attendees.map((a) => outcome(register(a, event._id))));

      expect(results.filter((r) => r.ok)).toHaveLength(5);
      expect(results.filter((r) => !r.ok && r.code === "EVENT_FULL")).toHaveLength(25);
      expect(await registeredCountOf(event._id)).toBe(5);
      expect(await activeCount(event._id)).toBe(5);
    });

    it(`same attendee, 10 requests at once: exactly one wins (run ${i})`, async () => {
      const organizer = await createUser("organizer");
      const attendee = await createUser("attendee");
      const event = await createEvent(organizer, { capacity: 10 });

      const results = await Promise.all(
        Array.from({ length: 10 }, () => outcome(register(attendee, event._id))),
      );

      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results.filter((r) => !r.ok && r.code === "ALREADY_REGISTERED")).toHaveLength(9);
      expect(await registeredCountOf(event._id)).toBe(1);
      expect(await activeCount(event._id)).toBe(1);
    });
  }
});
