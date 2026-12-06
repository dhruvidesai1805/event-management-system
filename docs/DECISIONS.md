# Decisions, assumptions and trade-offs

## Data model

- **users**: `name`, `email` (lowercased, unique index), `passwordHash` (bcrypt, `select: false`, never serialized), `role` (`organizer | attendee`), timestamps.
- **events**: `organizerId` (indexed), `title`, `description`, `startsAt` (UTC `Date`), `timeZone` (IANA), `location`, `capacity` (integer ≥ 1), `status` (`draft | published | canceled`), `registeredCount` (denormalized, ≥ 0), timestamps. Indexes: `{status, startsAt}` for the public listing and `{organizerId, startsAt: -1}` for the organizer dashboard.
- **registrations**: `eventId`, `userId`, `status` (`active | canceled`), `createdAt`, `canceledAt`. Indexes: a **partial unique** `{eventId, userId}` where `status = "active"`, `{userId, status, createdAt: -1}`, and `{eventId, status, createdAt}`.
- Re-registering after a cancel inserts a **new** document. Canceled rows are kept as history and are excluded from the unique index.
- Indexes are built at startup (`Model.init()` in `connectDB`) and in test setup, so correctness never depends on lazy index builds.

## Why MongoDB with a replica set

Registering touches two documents: the event counter and the registration. They must change together or not at all. MongoDB only supports multi-document transactions on a replica set (or sharded cluster), so local development uses a **single-node replica set** in Docker. Atlas clusters are replica sets already. Tests use either the Docker set or `mongodb-memory-server` in replica-set mode, never a standalone server.

`directConnection=true` is used for the local single-node set: the driver connects straight to `localhost:27017` instead of discovering members by their advertised host names, which may not resolve from the host machine.

## How the capacity constraint works

Three layers, all inside one transaction (`registrationService.register`):

1. **Atomic conditional increment.** `findOneAndUpdate({ _id, status: "published", startsAt: { $gt: now }, $expr: { $lt: ["$registeredCount", "$capacity"] } }, { $inc: { registeredCount: 1 } })`. MongoDB evaluates the filter and applies the `$inc` atomically on that document.
2. **Insert the registration** in the same transaction.
3. **Partial unique index** on `(eventId, userId)` for active rows. A duplicate throws error 11000, which aborts the transaction and **rolls back the increment** from step 1. The error maps to `ALREADY_REGISTERED`.

Sequence for two attendees racing for the last place (capacity 1, count 0):

```
A: txn start → conditional $inc matches (0 < 1) → count = 1 (uncommitted)
B: txn start → conditional $inc on the same document → WriteConflict (TransientTransactionError)
A: insert registration → commit                   ✔ registered
B: driver retries the transaction → filter now sees 1 < 1 = false → no match
B: follow-up read: published, upcoming, full → EVENT_FULL ✘
```

If the conditional update matches nothing, a follow-up read inside the same session gives a precise reason: missing or draft → `EVENT_NOT_AVAILABLE`, canceled → `EVENT_CANCELED`, started → `EVENT_STARTED`, user already holds an active place → `ALREADY_REGISTERED`, otherwise `EVENT_FULL`. The `ALREADY_REGISTERED` check before `EVENT_FULL` is a small refinement of the spec: when a full event's only place belongs to the requester, "already registered" is the accurate answer, and the "same attendee × 10" concurrency test depends on it.

**Retries:** the driver's `session.withTransaction` retries `TransientTransactionError` / `UnknownTransactionCommitResult` until its internal time limit. Around it there is a small bounded loop (3 attempts, jittered backoff). If even that is exhausted, the API returns `409 TRANSACTION_FAILED` ("please retry") rather than a 500. Business errors (`AppError`) are never retried.

**Cancel** (`registrationService.cancel`), also in a transaction: load the registration scoped by `userId` (404 when missing or not yours, 409 `ALREADY_CANCELED` when already canceled) and check that the event hasn't started (409 `EVENT_STARTED`). Then flip the status with a filter that includes `status: "active"`, so at most one concurrent cancel can match, and only after a match run `$inc: -1` (guarded by `registeredCount > 0`). A test fires 5 concurrent cancels of the same registration and asserts exactly one decrement.

**Capacity edits** (`eventService.updateEvent`): the guard is part of the update filter, `registeredCount: { $lte: newCapacity }`, so the check and the write are one atomic operation. If nothing matches, a follow-up read returns 404 (not yours or missing), 409 `EVENT_CANCELED` / `EVENT_STARTED` (read-only), or 409 `CAPACITY_BELOW_REGISTRATIONS` with `details.currentCount`.

**Who writes `registeredCount`** (checked by grep over `src/` and `scripts/`):

- In application code: only `registrationService.register` (`$inc: +1`) and `registrationService.cancel` (`$inc: -1`), both inside transactions. `eventService.createEvent` sets it to `0` on insert. Update payloads come from Zod schemas that do not contain the field, so clients cannot set it (a test sends `registeredCount: 5` and asserts it is ignored).
- In operational scripts (outside the request path): `scripts/seed.ts` writes counts together with the matching registrations, then verifies they agree, and `scripts/reconcile.ts --fix` repairs drift.

**Safety net:** `npm run reconcile` recomputes counts from active registrations and reports drift (`--fix` corrects it). A randomized test of 80 mixed register/cancel steps asserts `registeredCount === active registrations` after every step.

## Time zone strategy

- Store the instant as a UTC `Date` (`startsAt`) **plus** the IANA zone (`timeZone`) the organizer chose. The zone is needed to display "local time at the venue" and to edit the wall-clock time later.
- The event form takes date + time + zone (defaulting to the browser's zone) and converts with `date-fns-tz`'s `fromZonedTime`, which resolves the offset **for that date**, so DST is handled. Tests cover New York in summer versus winter, and India's +5:30 offset.
- Display uses the event's zone with an abbreviation (`Sat, 12 Dec 2026, 6:00 PM IST`). Detail pages also show the viewer's local time when it differs.
- Zone validation: a zone is valid when `Intl` accepts it **and** its canonical form appears in `Intl.supportedValuesOf("timeZone")`. Canonicalizing first is necessary because ICU lists some zones under legacy names (Node lists `Asia/Calcutta`, not `Asia/Kolkata`). Pickers show the modern names.
- Abbreviations: `Intl` only gives friendly names for some locale/zone pairs, so several English locales are tried and the first non-offset answer wins (e.g. `IST` from `en-IN`, `BST` from `en-GB`). Otherwise the display falls back to `GMT+x`.

## Auth shortcuts and how to harden them for production

| Shortcut here | Production approach |
|---|---|
| Role chosen at signup | Admin-assigned or invite-based organizer roles; attendees by default |
| Single long-lived JWT (24h), no revocation | Short-lived access token plus rotating refresh token, with a server-side session store or denylist for logout/revocation |
| CSRF relies on `SameSite=Lax` + JSON bodies | Add CSRF tokens (double-submit or synchronizer) or check `Origin`/`Sec-Fetch-Site` on mutations |
| No rate limiting | Rate-limit login/signup per IP and account; progressive delays and lockout after failures |
| No email verification | Verify the address before allowing registrations/organizing |
| No password reset | Time-limited, single-use reset tokens sent by email |
| Password policy: 8 to 72 chars | Stronger policy and breached-password checks (e.g. HIBP k-anonymity); consider passkeys |
| `JWT_SECRET` in `.env` | Secret manager (Vault, AWS/GCP Secrets Manager), rotation with key IDs (`kid`) |
| No audit log | Append-only audit log of logins, role changes, publish/cancel actions |

Other notes: cookies are `httpOnly`, `SameSite=Lax`, and `secure` in production. Basic security headers are set in `next.config.ts` (`X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `COOP`). Login compares against a dummy bcrypt hash for unknown emails to reduce user enumeration through timing. The session is re-checked against the database on every request, so deleted users lose access immediately.

**bcryptjs instead of native `bcrypt`:** same algorithm and hash format, pure JavaScript, so `npm install` works without a native build toolchain (notably on Windows). Cost factor 10.

## Organizer cancels an event with registrations

Status becomes `canceled` (terminal). **Active registrations are kept unchanged** as history, and `registeredCount` is not altered. The event:

- disappears from the public listing but stays viewable by direct URL with a "canceled" notice and registration disabled;
- blocks new registrations (`EVENT_CANCELED`);
- moves out of attendees' **Upcoming** tab into **Canceled / past**, labeled "Canceled by organizer" (`category: "event_canceled"`).

Attendees may still cancel such a registration before the original start time. This is harmless and keeps the cancel rules simple.

## State machine

```
draft ──publish──▶ published ──cancel──▶ canceled (terminal)
  └────────────cancel─────────────────────▲
```

- `published → draft` is **not allowed**: reverting would hide an event people have registered for.
- Publishing requires `startsAt` in the future.
- **Read-only once started:** a published event whose start time has passed can't be edited or canceled (409 `EVENT_STARTED`). This is how this document resolves the self-contradictory Section 5, rule 7 of the spec.
- **Drafts stay editable and cancelable even if their date has passed.** They were never public and can't have registrations, so letting the organizer fix the date (then publish) is more useful than stranding them. Any new `startsAt` must still be in the future.
- Canceled events are read-only.
- Cancelling a **registration** is allowed until the event starts, then 409 `EVENT_STARTED`.

## Other assumptions

- Non-owners get **404** on organizer routes (existence isn't revealed). The wrong role gets **403**. Invalid ObjectIds get 404.
- `POST /api/events/:id/register` with an invalid id returns 404 `EVENT_NOT_AVAILABLE`, consistent with drafts and missing events.
- Validation precedence: authentication and role are checked before body validation, so unauthenticated callers get 401 rather than field errors.
- The organizer list reports `activeRegistrations` from `registeredCount`, which the transactional services keep equal to the real count (verified by tests and `reconcile`). This avoids an aggregation per dashboard load.
- The organizer attendee list includes canceled registrations with their status, for a complete picture.
- Public listing ties on `startsAt` are broken by `_id` so pagination is stable.
- The listing page size is capped at 50.

## Trade-offs

- **Denormalized counter vs counting:** `registeredCount` makes the capacity check a single atomic conditional update and keeps listings cheap. The cost is that it must only change transactionally. This is enforced by keeping all writes in one service and backed by `reconcile`. Counting active registrations inside a transaction would also work, but it needs extra locking and costs more per read.
- **No waitlist, no email, no payments:** out of scope by design.
- **Offset pagination** (`page` / `limit`): simple and fine at this scale. Cursor pagination on `(startsAt, _id)` would be better for large or fast-changing lists.
- **Client-rendered data pages:** pages are thin server shells that render client components using TanStack Query. That matches the spec's loading/empty/error requirements and keeps one data path (the REST API) for UI, tests and scripts. Server-side data rendering would improve first paint and SEO for the public listing.
- **Next.js 16 Cache Components** is left enabled (the scaffold default). Every API handler reads the request before anything else, so no handler is prerendered. Internal Next.js errors are rethrown from the shared error handler.

## Additional dependencies

Beyond the fixed stack: `bcryptjs` (see above), `mongodb-memory-server` (tests without Docker), `tsx` (run TypeScript scripts), `dotenv` (load `.env` in scripts and tests), `eslint-config-prettier` (stop ESLint and Prettier conflicting), and the packages the shadcn/ui CLI installs (`radix-ui`, `lucide-react`, `sonner`, `class-variance-authority`, `cn`, `tw-animate-css`, `next-themes`).

## Visual design

The UI follows the Airtable-style design language described at getdesign.md/airtable (a third-party analysis, not an official Airtable spec): white canvas, near-black ink (`#181d26`) for primary buttons and headings, `#dddddd` hairline borders, flat colour-blocked surfaces instead of gradients or shadows, a signature palette (coral, forest, cream and pastel demo-card colours), radii of 6px for inputs, 10px for cards and 12px for buttons and signature cards, 96px section rhythm, and display weights capped at 500. Haas Grotesk is licensed, so Inter (with its optical-size axis) is used, as that spec suggests. Only the design language is borrowed; the product name and logo are this project's own. Tokens live in `src/app/globals.css`.
