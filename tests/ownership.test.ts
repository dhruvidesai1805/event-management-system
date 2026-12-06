import { describe, expect, it } from "vitest";
import { POST as signupRoute } from "@/app/api/auth/signup/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { GET as meRoute } from "@/app/api/auth/me/route";
import { POST as registerRoute } from "@/app/api/events/[id]/register/route";
import { GET as myRegistrationsRoute } from "@/app/api/me/registrations/route";
import { DELETE as cancelRegistrationRoute } from "@/app/api/registrations/[id]/route";
import {
  GET as organizerListRoute,
  POST as organizerCreateRoute,
} from "@/app/api/organizer/events/route";
import {
  GET as organizerGetRoute,
  PATCH as organizerPatchRoute,
} from "@/app/api/organizer/events/[id]/route";
import { POST as publishRoute } from "@/app/api/organizer/events/[id]/publish/route";
import { POST as cancelEventRoute } from "@/app/api/organizer/events/[id]/cancel/route";
import { GET as attendeeListRoute } from "@/app/api/organizer/events/[id]/registrations/route";
import { Event } from "@/models/Event";
import { register } from "@/services/registrationService";
import { createEvent, createUser, ctx, json, makeRequest, pastDate } from "./helpers";

const future = () => new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

const validEvent = () => ({
  title: "Rooftop meetup",
  description: "Talks and snacks",
  startsAt: future(),
  timeZone: "Europe/London",
  location: "London",
  capacity: 20,
});

describe("authentication", () => {
  it("returns 401 on protected routes without a session", async () => {
    const organizer = await createUser("organizer");
    const event = await createEvent(organizer);
    const id = event._id.toString();

    const responses = await Promise.all([
      meRoute(await makeRequest("/api/auth/me")),
      myRegistrationsRoute(await makeRequest("/api/me/registrations")),
      registerRoute(
        await makeRequest(`/api/events/${id}/register`, { method: "POST" }),
        ctx({ id }),
      ),
      cancelRegistrationRoute(
        await makeRequest(`/api/registrations/${id}`, { method: "DELETE" }),
        ctx({ id }),
      ),
      organizerListRoute(await makeRequest("/api/organizer/events")),
      organizerCreateRoute(
        await makeRequest("/api/organizer/events", { method: "POST", body: validEvent() }),
      ),
      organizerGetRoute(await makeRequest(`/api/organizer/events/${id}`), ctx({ id })),
      attendeeListRoute(
        await makeRequest(`/api/organizer/events/${id}/registrations`),
        ctx({ id }),
      ),
    ]);
    for (const res of responses) {
      expect(res.status).toBe(401);
      expect((await json(res)).error.code).toBe("UNAUTHENTICATED");
    }
  });

  it("signs up, logs in, sets an httpOnly cookie and never returns passwordHash", async () => {
    const signupRes = await signupRoute(
      await makeRequest("/api/auth/signup", {
        method: "POST",
        body: { name: "Ann", email: "Ann@Example.com", password: "Password123!", role: "attendee" },
      }),
    );
    expect(signupRes.status).toBe(201);
    const signupBody = await json(signupRes);
    expect(signupBody.user.email).toBe("ann@example.com");
    expect(JSON.stringify(signupBody)).not.toContain("passwordHash");
    const cookie = signupRes.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/event_session=/);
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(cookie.toLowerCase()).toContain("samesite=lax");

    const dup = await signupRoute(
      await makeRequest("/api/auth/signup", {
        method: "POST",
        body: { name: "Ann", email: "ann@example.com", password: "Password123!", role: "attendee" },
      }),
    );
    expect(dup.status).toBe(409);
    expect((await json(dup)).error.code).toBe("EMAIL_IN_USE");

    const loginRes = await loginRoute(
      await makeRequest("/api/auth/login", {
        method: "POST",
        body: { email: "ann@example.com", password: "Password123!" },
      }),
    );
    expect(loginRes.status).toBe(200);
    expect(JSON.stringify(await json(loginRes))).not.toContain("passwordHash");

    const badLogin = await loginRoute(
      await makeRequest("/api/auth/login", {
        method: "POST",
        body: { email: "ann@example.com", password: "wrong-password" },
      }),
    );
    expect(badLogin.status).toBe(401);
    expect((await json(badLogin)).error.code).toBe("INVALID_CREDENTIALS");
  });

  it("returns field-level validation errors", async () => {
    const res = await signupRoute(
      await makeRequest("/api/auth/signup", {
        method: "POST",
        body: { name: "", email: "nope", password: "short", role: "admin" },
      }),
    );
    expect(res.status).toBe(400);
    const body = await json(res);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(body.error.details.fieldErrors).sort()).toEqual(
      ["email", "name", "password", "role"].sort(),
    );
  });
});

describe("role checks", () => {
  it("returns 403 when an attendee calls organizer routes", async () => {
    const attendee = await createUser("attendee");
    const organizer = await createUser("organizer");
    const event = await createEvent(organizer);
    const id = event._id.toString();

    const responses = await Promise.all([
      organizerListRoute(await makeRequest("/api/organizer/events", { user: attendee })),
      organizerCreateRoute(
        await makeRequest("/api/organizer/events", {
          method: "POST",
          user: attendee,
          body: validEvent(),
        }),
      ),
      publishRoute(
        await makeRequest(`/api/organizer/events/${id}/publish`, {
          method: "POST",
          user: attendee,
        }),
        ctx({ id }),
      ),
      attendeeListRoute(
        await makeRequest(`/api/organizer/events/${id}/registrations`, { user: attendee }),
        ctx({ id }),
      ),
    ]);
    for (const res of responses) {
      expect(res.status).toBe(403);
      expect((await json(res)).error.code).toBe("FORBIDDEN");
    }
  });

  it("returns 403 with a clear message when an organizer tries to register", async () => {
    const organizer = await createUser("organizer");
    const event = await createEvent(organizer);
    const id = event._id.toString();
    const res = await registerRoute(
      await makeRequest(`/api/events/${id}/register`, { method: "POST", user: organizer }),
      ctx({ id }),
    );
    expect(res.status).toBe(403);
    expect((await json(res)).error.message).toMatch(/organizers can't register/i);
  });

  it("maps register failures to the documented status codes", async () => {
    const organizer = await createUser("organizer");
    const attendee = await createUser("attendee");
    const draft = await createEvent(organizer, { status: "draft" });
    const full = await createEvent(organizer, { capacity: 1 });
    await register(await createUser("attendee"), full._id);

    const draftRes = await registerRoute(
      await makeRequest(`/api/events/${draft._id}/register`, { method: "POST", user: attendee }),
      ctx({ id: draft._id.toString() }),
    );
    expect(draftRes.status).toBe(404);
    expect((await json(draftRes)).error.code).toBe("EVENT_NOT_AVAILABLE");

    const fullRes = await registerRoute(
      await makeRequest(`/api/events/${full._id}/register`, { method: "POST", user: attendee }),
      ctx({ id: full._id.toString() }),
    );
    expect(fullRes.status).toBe(409);
    expect((await json(fullRes)).error.code).toBe("EVENT_FULL");

    const okRes = await registerRoute(
      await makeRequest(`/api/events/not-an-id/register`, { method: "POST", user: attendee }),
      ctx({ id: "not-an-id" }),
    );
    expect(okRes.status).toBe(404);
  });
});

describe("ownership", () => {
  it("hides organizer 1's event from organizer 2 on every organizer route (404)", async () => {
    const owner = await createUser("organizer");
    const other = await createUser("organizer");
    const event = await createEvent(owner, { status: "draft" });
    const id = event._id.toString();

    const responses = await Promise.all([
      organizerGetRoute(
        await makeRequest(`/api/organizer/events/${id}`, { user: other }),
        ctx({ id }),
      ),
      organizerPatchRoute(
        await makeRequest(`/api/organizer/events/${id}`, {
          method: "PATCH",
          user: other,
          body: { title: "Hijacked" },
        }),
        ctx({ id }),
      ),
      publishRoute(
        await makeRequest(`/api/organizer/events/${id}/publish`, { method: "POST", user: other }),
        ctx({ id }),
      ),
      cancelEventRoute(
        await makeRequest(`/api/organizer/events/${id}/cancel`, { method: "POST", user: other }),
        ctx({ id }),
      ),
      attendeeListRoute(
        await makeRequest(`/api/organizer/events/${id}/registrations`, { user: other }),
        ctx({ id }),
      ),
    ]);
    for (const res of responses) expect(res.status).toBe(404);

    const unchanged = await Event.findById(id).lean();
    expect(unchanged?.title).toBe("Test event");
    expect(unchanged?.status).toBe("draft");

    const list = await json(
      await organizerListRoute(await makeRequest("/api/organizer/events", { user: other })),
    );
    expect(list.events).toHaveLength(0);
  });

  it("ignores organizerId in the request body; ownership comes from the session", async () => {
    const owner = await createUser("organizer");
    const victim = await createUser("organizer");
    const res = await organizerCreateRoute(
      await makeRequest("/api/organizer/events", {
        method: "POST",
        user: owner,
        body: { ...validEvent(), organizerId: victim.id, status: "published", registeredCount: 5 },
      }),
    );
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.event.organizerId).toBe(owner.id);
    expect(body.event.status).toBe("draft");
    expect(body.event.registeredCount).toBe(0);
  });

  it("prevents an attendee from canceling another attendee's registration (404)", async () => {
    const organizer = await createUser("organizer");
    const alice = await createUser("attendee");
    const bob = await createUser("attendee");
    const event = await createEvent(organizer);
    const reg = await register(alice, event._id);

    const res = await cancelRegistrationRoute(
      await makeRequest(`/api/registrations/${reg.id}`, { method: "DELETE", user: bob }),
      ctx({ id: reg.id }),
    );
    expect(res.status).toBe(404);
    expect((await Event.findById(event._id).lean())?.registeredCount).toBe(1);

    const own = await cancelRegistrationRoute(
      await makeRequest(`/api/registrations/${reg.id}`, { method: "DELETE", user: alice }),
      ctx({ id: reg.id }),
    );
    expect(own.status).toBe(200);
    const again = await cancelRegistrationRoute(
      await makeRequest(`/api/registrations/${reg.id}`, { method: "DELETE", user: alice }),
      ctx({ id: reg.id }),
    );
    expect(again.status).toBe(409);
    expect((await json(again)).error.code).toBe("ALREADY_CANCELED");
  });

  it("lets the owner see attendees without exposing password hashes", async () => {
    const organizer = await createUser("organizer");
    const attendee = await createUser("attendee", "Visible Attendee");
    const event = await createEvent(organizer);
    await register(attendee, event._id);
    const id = event._id.toString();

    const res = await attendeeListRoute(
      await makeRequest(`/api/organizer/events/${id}/registrations`, { user: organizer }),
      ctx({ id }),
    );
    const body = await json(res);
    expect(res.status).toBe(200);
    expect(body.registrations[0]).toMatchObject({ name: "Visible Attendee", status: "active" });
    expect(JSON.stringify(body)).not.toContain("passwordHash");
  });
});

describe("event lifecycle through the API", () => {
  it("creates a draft, publishes it, and enforces the state machine", async () => {
    const organizer = await createUser("organizer");
    const created = await json(
      await organizerCreateRoute(
        await makeRequest("/api/organizer/events", {
          method: "POST",
          user: organizer,
          body: validEvent(),
        }),
      ),
    );
    const id = created.event.id;
    expect(created.event.status).toBe("draft");

    const publish = () =>
      makeRequest(`/api/organizer/events/${id}/publish`, { method: "POST", user: organizer }).then(
        (req) => publishRoute(req, ctx({ id })),
      );
    expect((await publish()).status).toBe(200);
    const again = await publish();
    expect(again.status).toBe(409);
    expect((await json(again)).error.code).toBe("INVALID_STATUS_TRANSITION");

    const cancel = await cancelEventRoute(
      await makeRequest(`/api/organizer/events/${id}/cancel`, { method: "POST", user: organizer }),
      ctx({ id }),
    );
    expect((await json(cancel)).event.status).toBe("canceled");

    const edit = await organizerPatchRoute(
      await makeRequest(`/api/organizer/events/${id}`, {
        method: "PATCH",
        user: organizer,
        body: { title: "Too late" },
      }),
      ctx({ id }),
    );
    expect(edit.status).toBe(409);
    expect((await publish()).status).toBe(409);
  });

  it("rejects past start times and keeps started events read-only", async () => {
    const organizer = await createUser("organizer");
    const past = await organizerCreateRoute(
      await makeRequest("/api/organizer/events", {
        method: "POST",
        user: organizer,
        body: { ...validEvent(), startsAt: pastDate().toISOString() },
      }),
    );
    expect(past.status).toBe(400);
    expect((await json(past)).error.details.fieldErrors.startsAt).toBeDefined();

    const started = await createEvent(organizer, { startsAt: pastDate() });
    const id = started._id.toString();
    const edit = await organizerPatchRoute(
      await makeRequest(`/api/organizer/events/${id}`, {
        method: "PATCH",
        user: organizer,
        body: { title: "Changed" },
      }),
      ctx({ id }),
    );
    expect(edit.status).toBe(409);
    expect((await json(edit)).error.code).toBe("EVENT_STARTED");

    const cancel = await cancelEventRoute(
      await makeRequest(`/api/organizer/events/${id}/cancel`, { method: "POST", user: organizer }),
      ctx({ id }),
    );
    expect(cancel.status).toBe(409);
  });

  it("returns the capacity conflict over HTTP with the current count", async () => {
    const organizer = await createUser("organizer");
    const event = await createEvent(organizer, { capacity: 5 });
    await register(await createUser("attendee"), event._id);
    await register(await createUser("attendee"), event._id);
    const id = event._id.toString();

    const res = await organizerPatchRoute(
      await makeRequest(`/api/organizer/events/${id}`, {
        method: "PATCH",
        user: organizer,
        body: { capacity: 1 },
      }),
      ctx({ id }),
    );
    expect(res.status).toBe(409);
    const body = await json(res);
    expect(body.error.code).toBe("CAPACITY_BELOW_REGISTRATIONS");
    expect(body.error.details.currentCount).toBe(2);
  });

  it("lists the attendee's registrations with categories", async () => {
    const organizer = await createUser("organizer");
    const attendee = await createUser("attendee");
    const upcoming = await createEvent(organizer, { title: "Upcoming" });
    const toCancel = await createEvent(organizer, { title: "Organizer cancels" });
    await register(attendee, upcoming._id);
    await register(attendee, toCancel._id);
    await Event.updateOne({ _id: toCancel._id }, { $set: { status: "canceled" } });

    const body = await json(
      await myRegistrationsRoute(await makeRequest("/api/me/registrations", { user: attendee })),
    );
    const byTitle = Object.fromEntries(
      body.registrations.map((r: { event: { title: string }; category: string }) => [
        r.event.title,
        r.category,
      ]),
    );
    expect(byTitle).toEqual({ Upcoming: "upcoming", "Organizer cancels": "event_canceled" });
  });
});
