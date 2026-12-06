import { describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { Registration } from "@/models/Registration";
import { updateEvent } from "@/services/eventService";
import { cancel, register } from "@/services/registrationService";
import { updateEventSchema } from "@/validators/event";
import {
  activeCount,
  createEvent,
  createUser,
  createUsers,
  outcome,
  pastDate,
  registeredCountOf,
} from "./helpers";

const oid = (id: string) => new mongoose.Types.ObjectId(id);

describe("capacity", () => {
  it("returns EVENT_FULL when the event is full", async () => {
    const organizer = await createUser("organizer");
    const [a, b] = await createUsers("attendee", 2);
    const event = await createEvent(organizer, { capacity: 1 });

    await register(a, event._id);
    expect(await outcome(register(b, event._id))).toEqual({ ok: false, code: "EVENT_FULL" });
    expect(await registeredCountOf(event._id)).toBe(1);
  });

  it("frees a place on cancel so another attendee can register", async () => {
    const organizer = await createUser("organizer");
    const [a, b] = await createUsers("attendee", 2);
    const event = await createEvent(organizer, { capacity: 1 });

    const reg = await register(a, event._id);
    await cancel(a, oid(reg.id));
    const second = await outcome(register(b, event._id));

    expect(second.ok).toBe(true);
    expect(await registeredCountOf(event._id)).toBe(1);
    expect(await activeCount(event._id)).toBe(1);
  });

  it("rejects draft, canceled, started and missing events with precise codes", async () => {
    const organizer = await createUser("organizer");
    const attendee = await createUser("attendee");
    const draft = await createEvent(organizer, { status: "draft" });
    const canceled = await createEvent(organizer, { status: "canceled" });
    const started = await createEvent(organizer, { startsAt: pastDate() });

    expect(await outcome(register(attendee, draft._id))).toEqual({
      ok: false,
      code: "EVENT_NOT_AVAILABLE",
    });
    expect(await outcome(register(attendee, canceled._id))).toEqual({
      ok: false,
      code: "EVENT_CANCELED",
    });
    expect(await outcome(register(attendee, started._id))).toEqual({
      ok: false,
      code: "EVENT_STARTED",
    });
    expect(await outcome(register(attendee, new mongoose.Types.ObjectId()))).toEqual({
      ok: false,
      code: "EVENT_NOT_AVAILABLE",
    });
  });

  it("refuses to reduce capacity below active registrations (409 with the current count)", async () => {
    const organizer = await createUser("organizer");
    const attendees = await createUsers("attendee", 3);
    const event = await createEvent(organizer, { capacity: 5 });
    for (const a of attendees) await register(a, event._id);

    const err = await updateEvent(organizer, event._id, { capacity: 2 }).catch((e) => e);
    expect(err.code).toBe("CAPACITY_BELOW_REGISTRATIONS");
    expect(err.status).toBe(409);
    expect(err.details.currentCount).toBe(3);
    expect(err.message).toContain("3");

    const ok = await updateEvent(organizer, event._id, { capacity: 3 });
    expect(ok.capacity).toBe(3);
    expect(ok.placesRemaining).toBe(0);
  });

  it("rejects zero, negative and fractional capacity at validation", () => {
    for (const capacity of [0, -1, 2.5]) {
      expect(updateEventSchema.safeParse({ capacity }).success).toBe(false);
    }
    expect(updateEventSchema.safeParse({ capacity: 1 }).success).toBe(true);
  });

  it("does not decrement twice on double cancel", async () => {
    const organizer = await createUser("organizer");
    const [a, b] = await createUsers("attendee", 2);
    const event = await createEvent(organizer, { capacity: 5 });
    const reg = await register(a, event._id);
    await register(b, event._id);

    await cancel(a, oid(reg.id));
    expect(await outcome(cancel(a, oid(reg.id)))).toEqual({ ok: false, code: "ALREADY_CANCELED" });
    expect(await registeredCountOf(event._id)).toBe(1);
  });

  it("decrements exactly once when the same registration is canceled concurrently", async () => {
    const organizer = await createUser("organizer");
    const [a, b] = await createUsers("attendee", 2);
    const event = await createEvent(organizer, { capacity: 5 });
    const reg = await register(a, event._id);
    await register(b, event._id);

    const results = await Promise.all(
      Array.from({ length: 5 }, () => outcome(cancel(a, oid(reg.id)))),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await registeredCountOf(event._id)).toBe(1);
  });

  it("blocks canceling a registration once the event has started", async () => {
    const organizer = await createUser("organizer");
    const attendee = await createUser("attendee");
    const event = await createEvent(organizer, { startsAt: pastDate(), registeredCount: 1 });
    const reg = await Registration.create({ eventId: event._id, userId: attendee.id });

    expect(await outcome(cancel(attendee, reg._id))).toEqual({ ok: false, code: "EVENT_STARTED" });
    expect(await registeredCountOf(event._id)).toBe(1);
  });

  it("keeps registeredCount equal to the real active count after a random mixed sequence", async () => {
    const organizer = await createUser("organizer");
    const attendees = await createUsers("attendee", 8);
    const event = await createEvent(organizer, { capacity: 5 });

    // Deterministic pseudo-random sequence (LCG) so failures are reproducible.
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 2 ** 32;
      return seed / 2 ** 32;
    };
    const active = new Map<string, string>();

    for (let step = 0; step < 80; step++) {
      const attendee = attendees[Math.floor(rand() * attendees.length)];
      const current = active.get(attendee.id);
      if (current && rand() < 0.5) {
        await cancel(attendee, oid(current));
        active.delete(attendee.id);
      } else {
        const result = await outcome(register(attendee, event._id));
        if (result.ok) active.set(attendee.id, result.value.id);
      }
      const [count, real] = await Promise.all([
        registeredCountOf(event._id),
        activeCount(event._id),
      ]);
      expect(count).toBe(real);
      expect(real).toBeLessThanOrEqual(5);
    }
  });
});
