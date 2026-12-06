# Gatherly: Event Management App

Gatherly is a small event management app. **Organizers** create, publish and manage their events and see who registered. **Attendees** discover upcoming events, register, and manage their registrations. Capacity is never exceeded and nobody can hold two active places for the same event, even when many people register at the same moment.

**Stack:** Next.js 16 (App Router + Route Handlers), React 19, TypeScript (strict), MongoDB 7 + Mongoose (multi-document transactions), Zod, Tailwind CSS + shadcn/ui, TanStack Query, Vitest.

| Document                                   | Contents                                                   |
| ------------------------------------------ | ---------------------------------------------------------- |
| This README                                | Setup, environment, seeded accounts, tests, scripts, API   |
| [docs/DECISIONS.md](docs/DECISIONS.md)     | Data model, key decisions, assumptions and trade-offs      |
| [docs/STATUS.md](docs/STATUS.md)           | What is done, what is unfinished, what I would improve     |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) | 5-minute walkthrough, including the capacity demonstration |
| [docs/AI_USAGE.md](docs/AI_USAGE.md)       | How AI tools were used and what was verified               |

---

## Quick start

### Prerequisites

- **Node.js 20.9 or newer** (developed on Node 24)
- **A MongoDB replica set.** Registration uses multi-document transactions, which MongoDB only supports on replica sets. Pick one:
  - **Option A: MongoDB Atlas** (a free cluster works). Every Atlas cluster is a replica set.
  - **Option B: Docker.** The included `docker-compose.yml` starts a single-node replica set.

### 1. Install dependencies

```bash
npm install
```

### 2. Create your `.env`

```bash
cp .env.example .env        # Windows (cmd): copy .env.example .env
```

Then generate a session secret and paste it into `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Point the app at MongoDB

**Option A: MongoDB Atlas.** Set `MONGODB_URI` to your cluster's connection string, with `event_app` as the database name:

```
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster-host>/event_app?retryWrites=true&w=majority
```

Do **not** add `directConnection=true` or `replicaSet=rs0` to an Atlas (`mongodb+srv://`) URI. Those options are only for the local Docker set, and Atlas supplies the replica set details itself. Also allow your IP address under _Network Access_ in Atlas.

**Option B: Docker.** Keep the default `MONGODB_URI` from `.env.example` and start MongoDB:

```bash
docker compose up -d
docker compose ps           # wait until the status is "healthy"
```

The container initializes the replica set `rs0` automatically and reports healthy once the node is PRIMARY. Data persists in a named volume.

### 4. Seed demo data and run

```bash
npm run seed
npm run dev                 # http://localhost:3000
```

`npm run seed` is safe to re-run. It deletes the previous seed data and recreates it, with dates relative to today so the demo never goes stale.

---

## Demo accounts

All seeded accounts use the password **`Password123!`** (demo only). The login page also has one-click buttons that fill in the organizer and attendee accounts.

| Name             | Email                  | Role      |
| ---------------- | ---------------------- | --------- |
| Olivia Organizer | organizer1@example.com | organizer |
| Omar Organizer   | organizer2@example.com | organizer |
| Ava Attendee     | attendee1@example.com  | attendee  |
| Ben Attendee     | attendee2@example.com  | attendee  |
| Chloe Attendee   | attendee3@example.com  | attendee  |

Seeded events span the Asia/Kolkata, America/New_York and Europe/London time zones. Each one demonstrates a specific requirement:

| Event                                         | Owner  | Demonstrates                                        |
| --------------------------------------------- | ------ | --------------------------------------------------- |
| Bengaluru Product Design Summit               | Olivia | Normal open event with plenty of places             |
| Chef's Table: One Seat Left                   | Olivia | Capacity 1, no registrations: the "last place" race |
| Sunrise Yoga on the Rooftop                   | Olivia | Full event (2 of 2): registration blocked           |
| Winter Hack Night (draft)                     | Olivia | Draft: hidden from the public, publishable          |
| Riverside Jazz Picnic                         | Olivia | Canceled event that still has registrations         |
| Autumn Startup Mixer                          | Olivia | Past event: viewable, registration closed           |
| Data Engineering Meetup, Watercolour Workshop | Omar   | Another organizer's events                          |
| Omar's Private Planning Session (draft)       | Omar   | Ownership checks: Olivia can't see or edit it       |

Ava, Ben and Chloe have a few registrations, including one canceled registration, so both attendee dashboard tabs have content.

---

## Features

**Public visitors**

- Home page with a live calendar of the current month: days with open events in mint, full events in coral. Next to it, a "next up" card cycles through upcoming events like stories. The card can be hidden to see every date.
- Published, upcoming events as a paginated **list** or a month **calendar** (switch at the top; the choice is kept in the URL). In the calendar, clicking a day lists its events.
- Event detail pages: description, schedule, location, capacity and places remaining. Canceled, past and full events are clearly labeled, and their Register button is replaced by an explanation.

**Attendees**

- Register for an event, after a confirmation dialog that summarizes it.
- Cancel their own registration until the event starts. Cancelling releases the place immediately.
- A dashboard with **Upcoming** and **Canceled / past** tabs. Events the organizer canceled are labeled "Canceled by organizer".

**Organizers**

- Create events as drafts, edit them, publish them and cancel them. Publishing and cancelling each ask for confirmation, and the cancel dialog warns how many people are registered.
- A dashboard with each event's status, capacity, active registrations and places remaining.
- An attendee list per event with name, email, registration time and status.

**Across the app**

- **Time zones:** times are always shown in the event's own time zone (e.g. `Sat, 12 Dec 2026, 6:00 PM IST`), with the viewer's local time alongside when it differs. The event form takes a local date, time and time zone, and converts them to UTC correctly, including across daylight-saving changes.
- **Feedback:** every data view has loading, empty and error (with Retry) states. Success and error toasts use the server's messages, and buttons are disabled while a request is in progress.
- **Access control:** every role and ownership check happens in the API. The UI only hides actions for convenience.

### How capacity is guaranteed

Registration runs inside a MongoDB transaction with three safeguards:

1. **A conditional increment.** The event's counter only increases while `registeredCount < capacity`, and only if the event is published and hasn't started. MongoDB applies that check and the increment as one atomic step, so two requests can never both take the last place.
2. **The registration is inserted in the same transaction.** If anything fails, the increment is rolled back.
3. **A partial unique index on `(eventId, userId)` for active registrations.** The database itself rejects a second active registration for the same person and event.

The full explanation, including a step-by-step race between two requests, is in [docs/DECISIONS.md](docs/DECISIONS.md#how-the-capacity-constraint-works).

---

## Tests

```bash
npm test                    # run all suites once
npm run test:watch          # re-run on change
```

Tests run against a **real MongoDB replica set**, never mocks:

- **By default, no setup is needed.** When `MONGODB_URI_TEST` is empty, the tests start a temporary in-memory MongoDB 7 replica set. The MongoDB binary (about 100 MB) downloads once on the first run, then is cached.
- **To use your own database,** set `MONGODB_URI_TEST`. Its database name must contain `test`, because the tests delete all data between cases and refuse to run against anything else.

The assignment asks for verification of duplicate prevention, capacity handling, ownership checks and simultaneous registration:

| Requirement                       | Where it is tested                                                                                                                                                                                                                                                                             |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Duplicate-registration prevention | `tests/registration.test.ts`: second registration rejected, re-registering after a cancel allowed, the unique index exists and is enforced by the database itself                                                                                                                              |
| Capacity handling                 | `tests/capacity.test.ts`: full events rejected; cancelling frees a place; draft, canceled and started events rejected; capacity can't drop below active registrations; double cancel only frees one place; the counter always matches real registrations after 80 random register/cancel steps |
| Ownership and role checks         | `tests/ownership.test.ts`, which calls the real API route handlers: 401 without a session, 403 for the wrong role, 404 when another organizer reads, edits, publishes, cancels or lists attendees of an event, and no password hashes in any response                                          |
| Simultaneous registration         | `tests/concurrency.test.ts`: 20 attendees race for 1 place (exactly 1 succeeds), 30 race for 5 (exactly 5 succeed), and one attendee sends 10 requests at once (exactly 1 succeeds). Each scenario runs 5 times                                                                                |
| Discovery rules                   | `tests/discovery.test.ts`: only published upcoming events listed, pagination, date-window filter for the calendar, drafts return 404, canceled and past events viewable but closed                                                                                                             |
| Time zones                        | `tests/time.test.ts`: daylight-saving-correct conversion and formatting                                                                                                                                                                                                                        |

### Reproducing the simultaneous-registration check by hand

With the app running and seed data loaded, in a second terminal:

```bash
npm run concurrency-demo                                  # 20 attendees race for 1 place
npm run concurrency-demo -- --attendees=30 --capacity=5   # 30 race for 5
npm run concurrency-demo -- --event=<eventId>             # use an existing event
BASE_URL=http://localhost:3001 npm run concurrency-demo   # if the app runs on another port
```

The script logs in as Olivia, creates and publishes a fresh event, signs up throwaway attendees, and sends all their register requests to the running server at the same moment. It prints a results table showing exactly `capacity` successes, with every other request getting `EVENT_FULL`.

---

## Scripts

| Script                               | Purpose                                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`                        | Start the development server on port 3000                                                                          |
| `npm run build` / `npm start`        | Production build / serve it                                                                                        |
| `npm run seed`                       | Reset and recreate the demo data                                                                                   |
| `npm test` / `npm run test:watch`    | Run the test suites                                                                                                |
| `npm run concurrency-demo`           | Race many register requests against the running app                                                                |
| `npm run reconcile`                  | Check that every event's stored count matches its real active registrations; add `-- --fix` to repair any mismatch |
| `npm run lint` / `npm run typecheck` | Code quality checks                                                                                                |
| `npm run format`                     | Format the code with Prettier                                                                                      |

## Environment variables

| Variable              | Required | Default         | Description                                                                                         |
| --------------------- | -------- | --------------- | --------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`         | yes      | (none)          | MongoDB replica-set connection string (see Quick start)                                             |
| `MONGODB_URI_TEST`    | no       | (empty)         | Test database; its name must contain `test`. Leave empty to use the automatic in-memory replica set |
| `JWT_SECRET`          | yes      | (none)          | Secret for signing session tokens, at least 32 characters                                           |
| `SESSION_COOKIE_NAME` | no       | `event_session` | Session cookie name                                                                                 |
| `SESSION_TTL_HOURS`   | no       | `24`            | How long a login lasts                                                                              |

The app validates these on startup and stops with a readable message if any are missing or invalid. `.env` is git-ignored, and `.env.example` contains placeholders only.

**Why `directConnection=true` for the Docker URI?** The single replica-set member advertises its own host name, which may not be reachable from your machine. `directConnection=true` makes the driver connect to `localhost:27017` directly instead of looking that name up. Transactions still work because the node is the primary.

---

## Project structure

```
docker-compose.yml     MongoDB 7 single-node replica set with automatic initialization
scripts/               seed.ts, reconcile.ts, concurrency-demo.ts
src/
  app/                 Pages, and /api route handlers (thin: validate, authorize, call a service)
  components/          UI: home/ (calendar hero), dashboard/, events/, auth/, ui/ (shadcn/ui)
  hooks/               TanStack Query hooks for every API call
  lib/                 db, env validation, auth helpers, session, errors, time zones, event rules
  models/              Mongoose models: User, Event, Registration (with indexes)
  services/            Business logic: authService, eventService, registrationService
  validators/          Zod schemas shared by the API and the forms
  types/               Response types shared by the API and the UI
tests/                 Vitest suites
docs/                  DECISIONS, STATUS, AI_USAGE, DEMO_SCRIPT
```

All business rules live in `src/services/`. The route handlers only parse input, check the session and map errors to HTTP responses.

## API summary

All responses are JSON. Errors always have the shape `{ "error": { "code", "message", "details" } }`.

| Method     | Path                                      | Who               | Purpose                                                                                    |
| ---------- | ----------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------ |
| POST       | `/api/auth/signup`                        | public            | Create an account and log in                                                               |
| POST       | `/api/auth/login`                         | public            | Log in                                                                                     |
| POST       | `/api/auth/logout`                        | anyone            | Log out                                                                                    |
| GET        | `/api/auth/me`                            | anyone            | Current user, or 401                                                                       |
| GET        | `/api/events?page=&limit=&from=&to=`      | public            | Published upcoming events; optional `from`/`to` window (max 62 days) for the calendar view |
| GET        | `/api/events/:id`                         | public            | Event detail with places remaining (and the viewer's registration, for attendees)          |
| POST       | `/api/events/:id/register`                | attendee          | Register                                                                                   |
| GET        | `/api/me/registrations`                   | attendee          | My registrations                                                                           |
| DELETE     | `/api/registrations/:id`                  | attendee (owner)  | Cancel my registration                                                                     |
| GET, POST  | `/api/organizer/events`                   | organizer         | List my events / create a draft                                                            |
| GET, PATCH | `/api/organizer/events/:id`               | organizer (owner) | Read / edit                                                                                |
| POST       | `/api/organizer/events/:id/publish`       | organizer (owner) | Publish a draft                                                                            |
| POST       | `/api/organizer/events/:id/cancel`        | organizer (owner) | Cancel                                                                                     |
| GET        | `/api/organizer/events/:id/registrations` | organizer (owner) | Attendee list                                                                              |

| Status | Meaning                                                                                                                                                          |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | Validation failed, with per-field messages                                                                                                                       |
| 401    | Not logged in                                                                                                                                                    |
| 403    | Wrong role (e.g. an organizer trying to register)                                                                                                                |
| 404    | Not found, or belongs to someone else (existence isn't revealed)                                                                                                 |
| 409    | Conflict: `ALREADY_REGISTERED`, `EVENT_FULL`, `EVENT_CANCELED`, `EVENT_STARTED`, `ALREADY_CANCELED`, `CAPACITY_BELOW_REGISTRATIONS`, `INVALID_STATUS_TRANSITION` |

## Security notes and shortcuts

- **Auth:** email and password with bcrypt hashing. Sessions are signed JWTs in an `httpOnly`, `SameSite=Lax` cookie, marked `secure` in production. Password hashes are never returned by the API.
- **Demo shortcuts:** users choose their role at signup, and there is no rate limiting, email verification, password reset or session revocation.

[docs/DECISIONS.md](docs/DECISIONS.md#auth-shortcuts-and-how-to-harden-them-for-production) explains how each shortcut would be secured in production.

## Troubleshooting

| Problem                                                                                       | Fix                                                                                                                                |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `SRV URI does not support directConnection`                                                   | Remove `directConnection=true` and `replicaSet=rs0` from your Atlas `mongodb+srv://` URI                                           |
| `Transaction numbers are only allowed on a replica set member` / "transactions not supported" | Your URI points at a standalone MongoDB. Use Atlas or the Docker replica set                                                       |
| Atlas: connection times out                                                                   | Add your IP address under _Network Access_ in Atlas                                                                                |
| Docker: `ECONNREFUSED` or server selection timeout                                            | Check `docker compose ps` shows `healthy` and the URI includes `directConnection=true`                                             |
| Docker: status stays `starting`                                                               | Wait a few seconds on first boot. Logs: `docker compose logs mongo`. Fresh start: `docker compose down -v && docker compose up -d` |
| Port 27017 already in use                                                                     | Change the host port in `docker-compose.yml` (e.g. `"27018:27017"`) and in your URI                                                |
| Port 3000 already in use                                                                      | Run `npx next dev -p 3001`, and pass `BASE_URL=http://localhost:3001` to the demo script                                           |
| `Invalid environment configuration`                                                           | Create `.env` from `.env.example` and set `MONGODB_URI` and a 32+ character `JWT_SECRET`                                           |
| First `npm test` is slow                                                                      | The in-memory MongoDB binary downloads once, then is cached                                                                        |
