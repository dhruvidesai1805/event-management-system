# 5-minute demo script

**Before recording:** `docker compose up -d` (or Atlas), `npm run seed`, `npm run dev`. Have a terminal and two browser windows ready (one normal, one private).

## 0:00 Overview (20s)
- Open `http://localhost:3000`. "Gatherly lets organizers publish events and attendees register. The key guarantee: capacity is never exceeded and nobody can hold two active places."
- Scroll the listing: times shown in each event's zone (IST, EST, GMT), places remaining, a **Full** badge on Sunrise Yoga.

## 0:20 Organizer: create and publish (60s)
- Log in as **organizer1@example.com** / `Password123!` (the "Use Organizer" button).
- Dashboard: stats, status badges, capacity, registrations, places remaining.
- **Create event**: title, description, pick a date, 19:00, time zone `Asia/Kolkata`, capacity **2**. Point out the preview ("Attendees will see … IST · that's … for you").
- Save: it appears as a **Draft**. Open `/events` in the private window: not listed. Click **Publish**, confirm, refresh the private window: now listed.

## 1:20 Attendee: register, duplicate, cancel (60s)
- Private window: log in as **attendee3@example.com**. Open the new event and click **Register**: a confirmation dialog summarises the event; confirm. Toast; "You're registered"; places remaining drops to 1.
- Duplicate: in the terminal run
  `curl -X POST localhost:3000/api/events/<id>/register -H "cookie: event_session=<copy from devtools>"`
  and get `409 ALREADY_REGISTERED`.
- **Dashboard → Upcoming**: the event is listed. Click **Cancel**, confirm. It moves to **Canceled / past** with a muted "Canceled" badge, and the place is released.

## 2:20 Full and canceled states (30s)
- Open **Sunrise Yoga** (full): "This event is full", no register button.
- Open **Riverside Jazz Picnic** (canceled): canceled notice, registration closed. As attendee1, the dashboard shows it under "Canceled by organizer".
- Organizer: try to edit Sunrise Yoga's capacity down to **1**. The form shows "Capacity can't be lower than the 2 active registrations."

## 2:50 Ownership denial (40s)
- As Olivia, copy the id of Omar's draft (from `npm run seed` output) and open `/dashboard/organizer/events/<omarDraftId>/edit`: "Event not found".
- Terminal: `curl -i localhost:3000/api/organizer/events/<omarDraftId> -H "cookie: event_session=<olivia>"` returns **404** (existence not revealed). As an attendee, any organizer route returns **403**. Without a cookie: **401**.
- "These checks live in the API/service layer, and the UI only mirrors them. Tests call the route handlers directly to prove it."

## 3:30 The capacity guarantee (90s)
- Show `src/services/registrationService.ts`: in one transaction, a conditional `$inc` that matches only while `registeredCount < capacity`, then the registration insert. The partial unique index on `(eventId, userId)` for active rows rolls back the increment on duplicates.
- Show `tests/concurrency.test.ts`: 20 attendees racing for 1 place, 30 for 5, the same attendee 10 times, each repeated 5 times. Run `npx vitest run tests/concurrency.test.ts` (all green).
- Run `npm run concurrency-demo`: a table of 20 simultaneous HTTP requests, **1 REGISTERED, 19 EVENT_FULL**, and "Capacity was never exceeded".
- Run `npm run reconcile`: "No drift: every registeredCount matches its active registrations."

## 5:00 Wrap-up
- Docs: `docs/DECISIONS.md` (design and trade-offs), `docs/STATUS.md` (what's next).
