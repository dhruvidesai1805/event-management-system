import { describe, expect, it } from "vitest";
import { GET as listEvents } from "@/app/api/events/route";
import { GET as getEvent } from "@/app/api/events/[id]/route";
import { register } from "@/services/registrationService";
import { createEvent, createUser, ctx, json, makeRequest, pastDate } from "./helpers";

const DAY = 24 * 60 * 60 * 1000;

describe("public discovery", () => {
  it("lists only published upcoming events, soonest first", async () => {
    const organizer = await createUser("organizer");
    const later = await createEvent(organizer, {
      title: "Later",
      startsAt: new Date(Date.now() + 5 * DAY),
    });
    const sooner = await createEvent(organizer, {
      title: "Sooner",
      startsAt: new Date(Date.now() + 1 * DAY),
    });
    await createEvent(organizer, { title: "Draft", status: "draft" });
    await createEvent(organizer, { title: "Canceled", status: "canceled" });
    await createEvent(organizer, { title: "Past", startsAt: pastDate() });

    const res = await listEvents(await makeRequest("/api/events"));
    const body = await json(res);

    expect(res.status).toBe(200);
    expect(body.items.map((e: { id: string }) => e.id)).toEqual([
      sooner._id.toString(),
      later._id.toString(),
    ]);
    expect(body.total).toBe(2);
    expect(body.items[0].organizerName).toBe(organizer.name);
  });

  it("paginates with page and limit (default 12)", async () => {
    const organizer = await createUser("organizer");
    for (let i = 0; i < 14; i++) {
      await createEvent(organizer, { startsAt: new Date(Date.now() + (i + 1) * DAY) });
    }
    const first = await json(await listEvents(await makeRequest("/api/events")));
    expect(first.items).toHaveLength(12);
    expect(first.totalPages).toBe(2);

    const second = await json(await listEvents(await makeRequest("/api/events?page=2&limit=5")));
    expect(second.items).toHaveLength(5);
    expect(second.page).toBe(2);

    const bad = await listEvents(await makeRequest("/api/events?page=0"));
    expect(bad.status).toBe(400);
  });

  it("filters by a from/to window for the calendar, still upcoming and published only", async () => {
    const organizer = await createUser("organizer");
    const inWindow = await createEvent(organizer, {
      title: "In window",
      startsAt: new Date(Date.now() + 3 * DAY),
    });
    await createEvent(organizer, {
      title: "After window",
      startsAt: new Date(Date.now() + 20 * DAY),
    });
    await createEvent(organizer, {
      title: "Draft in window",
      status: "draft",
      startsAt: new Date(Date.now() + 4 * DAY),
    });
    await createEvent(organizer, { title: "Past", startsAt: pastDate() });

    // The window starts in the past: past events must still be excluded.
    const from = new Date(Date.now() - 5 * DAY).toISOString();
    const to = new Date(Date.now() + 10 * DAY).toISOString();
    const res = await listEvents(
      await makeRequest(
        `/api/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      ),
    );
    const body = await json(res);
    expect(res.status).toBe(200);
    expect(body.items.map((e: { id: string }) => e.id)).toEqual([inWindow._id.toString()]);
  });

  it("rejects invalid or oversized date windows", async () => {
    const now = Date.now();
    const backwards = await listEvents(
      await makeRequest(
        `/api/events?from=${new Date(now + DAY).toISOString()}&to=${new Date(now).toISOString()}`,
      ),
    );
    expect(backwards.status).toBe(400);

    const tooLong = await listEvents(
      await makeRequest(
        `/api/events?from=${new Date(now).toISOString()}&to=${new Date(now + 90 * DAY).toISOString()}`,
      ),
    );
    expect(tooLong.status).toBe(400);

    const garbage = await listEvents(await makeRequest("/api/events?from=yesterday"));
    expect(garbage.status).toBe(400);
  });

  it("returns 404 publicly for drafts and invalid ids", async () => {
    const organizer = await createUser("organizer");
    const draft = await createEvent(organizer, { status: "draft" });

    const res = await getEvent(
      await makeRequest(`/api/events/${draft._id}`),
      ctx({ id: draft._id.toString() }),
    );
    expect(res.status).toBe(404);

    const invalid = await getEvent(
      await makeRequest("/api/events/not-an-id"),
      ctx({ id: "not-an-id" }),
    );
    expect(invalid.status).toBe(404);
  });

  it("shows canceled and past events by direct URL with registration closed", async () => {
    const organizer = await createUser("organizer");
    const canceled = await createEvent(organizer, { status: "canceled" });
    const past = await createEvent(organizer, { startsAt: pastDate() });

    const c = await json(
      await getEvent(
        await makeRequest(`/api/events/${canceled._id}`),
        ctx({ id: canceled._id.toString() }),
      ),
    );
    expect(c.event.status).toBe("canceled");
    expect(c.event.isOpenForRegistration).toBe(false);

    const p = await json(
      await getEvent(
        await makeRequest(`/api/events/${past._id}`),
        ctx({ id: past._id.toString() }),
      ),
    );
    expect(p.event.isStarted).toBe(true);
    expect(p.event.isOpenForRegistration).toBe(false);
  });

  it("includes placesRemaining and the signed-in attendee's registration", async () => {
    const organizer = await createUser("organizer");
    const attendee = await createUser("attendee");
    const event = await createEvent(organizer, { capacity: 3 });
    const reg = await register(attendee, event._id);

    const anon = await json(
      await getEvent(
        await makeRequest(`/api/events/${event._id}`),
        ctx({ id: event._id.toString() }),
      ),
    );
    expect(anon.event.placesRemaining).toBe(2);
    expect(anon.event.myRegistration).toBeNull();

    const mine = await json(
      await getEvent(
        await makeRequest(`/api/events/${event._id}`, { user: attendee }),
        ctx({ id: event._id.toString() }),
      ),
    );
    expect(mine.event.myRegistration.id).toBe(reg.id);
  });
});
