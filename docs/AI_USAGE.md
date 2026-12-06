# AI usage

This project was generated with **Claude Code** (Anthropic) under human direction, following the written specification in `req.md`. The human owner supplied the requirements and environment (including the MongoDB connection) and is responsible for review before submission.

## What was verified automatically

- `npm test`: 54 Vitest tests against a real MongoDB 7 replica set (duplicates, capacity, state machine, ownership/authorization through the HTTP route handlers, discovery rules, time zone conversion, and concurrency tests repeated 5 times)
- `npm run lint`, `npm run typecheck`, `npm run build` all pass
- `npm run seed` (run twice to confirm idempotence), `npm run reconcile` (no drift), and `npm run concurrency-demo` against a running server (20 concurrent requests for 1 place: 1 success, 19 `EVENT_FULL`)
- Manual browser check of the listing, detail/register flow, attendee dashboard, organizer dashboard and the capacity-409 message in the edit form

## Areas to review closely

1. **Concurrency logic**: `src/services/registrationService.ts` (transaction boundaries, retry loop, failure-reason ordering) and the capacity guard in `src/services/eventService.ts`.
2. **Auth**: `src/lib/auth.ts`, `src/lib/session.ts` (JWT signing/verification, cookie flags) and that every route calls `requireRole` or `requireUser` as intended.
3. **Time zone conversion**: `src/lib/time.ts` (`zonedWallTimeToUtc`, zone validation with legacy ICU names, abbreviation fallback) and the event form's edit-mode handling of `startsAt`.
4. **Index setup**: `src/models/Registration.ts` (partial unique index) and `ensureIndexes()` in `src/lib/db.ts`. Confirm the index exists in your database (`db.registrations.getIndexes()`).
5. **Docker Compose**: it could not be run in the generation environment; verify `docker compose up -d` reaches `healthy`.

No secrets are committed. `.env` is git-ignored and `.env.example` contains placeholders only.
