import { describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { Registration } from "@/models/Registration";
import { cancel, register } from "@/services/registrationService";
import { activeCount, createEvent, createUser, outcome, registeredCountOf } from "./helpers";

describe("duplicate prevention", () => {
  it("rejects a second registration by the same attendee with ALREADY_REGISTERED", async () => {
    const organizer = await createUser("organizer");
    const attendee = await createUser("attendee");
    const event = await createEvent(organizer, { capacity: 10 });

    await register(attendee, event._id);
    const second = await outcome(register(attendee, event._id));

    expect(second).toEqual({ ok: false, code: "ALREADY_REGISTERED" });
    expect(await registeredCountOf(event._id)).toBe(1);
    expect(await activeCount(event._id)).toBe(1);
  });

  it("reports ALREADY_REGISTERED (not EVENT_FULL) when the attendee holds the last place", async () => {
    const organizer = await createUser("organizer");
    const attendee = await createUser("attendee");
    const event = await createEvent(organizer, { capacity: 1 });

    await register(attendee, event._id);
    expect(await outcome(register(attendee, event._id))).toEqual({
      ok: false,
      code: "ALREADY_REGISTERED",
    });
  });

  it("allows registering again after canceling, keeping the old row as history", async () => {
    const organizer = await createUser("organizer");
    const attendee = await createUser("attendee");
    const event = await createEvent(organizer, { capacity: 10 });

    const first = await register(attendee, event._id);
    await cancel(attendee, new mongoose.Types.ObjectId(first.id));
    const again = await register(attendee, event._id);

    expect(again.id).not.toBe(first.id);
    expect(await registeredCountOf(event._id)).toBe(1);
    expect(await activeCount(event._id)).toBe(1);
    expect(await Registration.countDocuments({ eventId: event._id })).toBe(2);
  });

  it("has the partial unique index on (eventId, userId) for active registrations", async () => {
    const indexes = await Registration.collection.indexes();
    const index = indexes.find(
      (i) => JSON.stringify(i.key) === JSON.stringify({ eventId: 1, userId: 1 }),
    );
    expect(index).toBeDefined();
    expect(index?.unique).toBe(true);
    expect(index?.partialFilterExpression).toEqual({ status: "active" });
  });

  it("enforces the unique index at the database level, bypassing the service", async () => {
    const organizer = await createUser("organizer");
    const attendee = await createUser("attendee");
    const event = await createEvent(organizer);

    await Registration.create({ eventId: event._id, userId: attendee.id });
    await expect(
      Registration.create({ eventId: event._id, userId: attendee.id }),
    ).rejects.toMatchObject({ code: 11000 });
    // Canceled rows don't count toward uniqueness.
    await Registration.create({ eventId: event._id, userId: attendee.id, status: "canceled" });
  });
});
