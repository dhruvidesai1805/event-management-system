# Status

## Completed

- All API endpoints in the spec, with thin route handlers, Zod validation, a consistent error shape and correct status codes
- Role and ownership checks in the API and service layer (scoped by the session user, never by request input)
- Transactional register/cancel with an atomic conditional `$inc`, a partial unique index and precise error codes
- Atomic capacity-reduction guard (409 with the current count)
- Event state machine (draft → published → canceled; started events read-only)
- Public listing (published + upcoming, paginated) and detail (drafts 404; canceled/past viewable, registration closed)
- Frontend: listing, detail (all registration states), login/signup with inline errors, attendee dashboard (Upcoming / Canceled-past), organizer dashboard, create/edit form with a time zone picker and live conversion preview, attendee list
- Loading skeletons, empty states with CTAs, error states with Retry, toasts, disabled buttons while mutating, query invalidation
- Confirmation dialogs (with an event summary) before registering, cancelling a registration, publishing and cancelling an event
- Upcoming events as a list or a month calendar view (backed by a date-window filter on the API)
- Home page hero: a live month calendar of real events (open/full days highlighted) with an auto-rotating "next up" spotlight card
- Visual design based on an Airtable-style design language (flat colour blocks, ink type, hairline borders); see DECISIONS.md
- Time zones: UTC + IANA storage, DST-correct conversion, zone-abbreviated display, viewer local time
- Docker Compose single-node replica set with an idempotent init healthcheck
- Seed (idempotent, relative dates), reconcile (`--fix`), HTTP concurrency demo
- 54 Vitest tests against a real replica set, including concurrency tests repeated 5 times
- Lint, typecheck and production build pass

## Simplified or not done

- Docker Compose was written to spec but could not be run in the build environment (Docker daemon unavailable). The app, seed, demo and tests were verified against a MongoDB 7 replica set started via `mongodb-memory-server`, and the app and seed were also run against a MongoDB Atlas cluster. Please run `docker compose up -d` once to confirm on your machine.
- Role chosen at signup (documented demo shortcut)
- No rate limiting, CSRF tokens, email verification, password reset or session revocation (see DECISIONS.md for the production plan)
- Offset pagination; no search or filters
- No dark mode toggle

## With more time

- Waitlist with automatic promotion when a place frees up
- Email confirmations and reminders (with calendar `.ics` attachments)
- Rate limiting and lockout on auth endpoints; CSRF tokens; refresh-token rotation
- End-to-end tests with Playwright covering the main journeys
- Observability: structured logs, request IDs, metrics on transaction retries and conflicts
- Deployment (Vercel + Atlas) with CI running lint, typecheck, tests and build
- Optimistic UI for register/cancel
- Server-rendered public listing for SEO and faster first paint; cursor pagination
- Event search, categories and images
