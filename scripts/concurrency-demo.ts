/**
 * Fires many simultaneous registration requests at a running server and
 * prints what happened. Requires `npm run dev` (or `npm start`) and seed data.
 *
 *   npm run concurrency-demo
 *   npm run concurrency-demo -- --attendees=30 --capacity=5
 *   npm run concurrency-demo -- --event=<eventId>     target an existing event
 *   BASE_URL=http://localhost:3001 npm run concurrency-demo
 *
 * By default it logs in as the seeded organizer, creates and publishes a fresh
 * event, signs up N throwaway attendee accounts, then sends all N register
 * requests at the same moment.
 */
import "dotenv/config";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";

function arg(name: string, fallback: string): string {
  const match = process.argv.find((a) => a.startsWith(`--${name}=`));
  return match ? match.slice(name.length + 3) : fallback;
}

const ATTENDEES = Number(arg("attendees", "20"));
const CAPACITY = Number(arg("capacity", "1"));
const EXISTING_EVENT = arg("event", "");

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function call(path: string, init: { method?: string; body?: unknown; cookie?: string } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: init.method ?? "GET",
    headers: {
      "content-type": "application/json",
      ...(init.cookie ? { cookie: init.cookie } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const body = (await res.json().catch(() => ({}))) as Json;
  const setCookie = res.headers.get("set-cookie");
  const cookie = setCookie ? setCookie.split(";")[0] : undefined;
  return { status: res.status, body, cookie };
}

async function main() {
  console.log(`\nConcurrency demo against ${BASE_URL}\n`);
  try {
    await fetch(BASE_URL);
  } catch {
    throw new Error(`Cannot reach ${BASE_URL}. Start the app with "npm run dev" first.`);
  }

  let eventId = EXISTING_EVENT;
  if (!eventId) {
    const login = await call("/api/auth/login", {
      method: "POST",
      body: { email: "organizer1@example.com", password: "Password123!" },
    });
    if (login.status !== 200 || !login.cookie) {
      throw new Error('Organizer login failed. Did you run "npm run seed"?');
    }
    const startsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const created = await call("/api/organizer/events", {
      method: "POST",
      cookie: login.cookie,
      body: {
        title: `Concurrency demo (${new Date().toLocaleTimeString()})`,
        description: "Created by scripts/concurrency-demo.ts",
        startsAt,
        timeZone: "UTC",
        location: "Load test arena",
        capacity: CAPACITY,
      },
    });
    eventId = created.body.event?.id;
    if (!eventId) throw new Error(`Could not create event: ${JSON.stringify(created.body)}`);
    await call(`/api/organizer/events/${eventId}/publish`, {
      method: "POST",
      cookie: login.cookie,
    });
    console.log(`Created and published event ${eventId} with capacity ${CAPACITY}.`);
  }

  const before = await call(`/api/events/${eventId}`);
  if (before.status !== 200) throw new Error(`Event ${eventId} is not publicly available.`);
  console.log(
    `Event "${before.body.event.title}": capacity ${before.body.event.capacity}, ` +
      `${before.body.event.registeredCount} registered before the race.`,
  );

  // Sign up throwaway attendees (outside the timed section).
  const runId = Date.now().toString(36);
  process.stdout.write(`Creating ${ATTENDEES} attendee accounts`);
  const cookies: string[] = [];
  for (let i = 0; i < ATTENDEES; i += 5) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(5, ATTENDEES - i) }, (_, j) =>
        call("/api/auth/signup", {
          method: "POST",
          body: {
            name: `Demo Attendee ${i + j + 1}`,
            email: `demo-${runId}-${i + j + 1}@example.com`,
            password: "Password123!",
            role: "attendee",
          },
        }),
      ),
    );
    for (const r of batch) {
      if (!r.cookie) throw new Error(`Signup failed: ${JSON.stringify(r.body)}`);
      cookies.push(r.cookie);
    }
    process.stdout.write(".");
  }
  console.log(" done.\n");

  console.log(`Firing ${ATTENDEES} register requests simultaneously...`);
  const started = performance.now();
  const results = await Promise.all(
    cookies.map((cookie, i) =>
      call(`/api/events/${eventId}/register`, { method: "POST", cookie }).then((r) => ({
        attendee: `Demo Attendee ${i + 1}`,
        status: r.status,
        result: r.status === 201 ? "REGISTERED" : (r.body.error?.code ?? "UNKNOWN"),
      })),
    ),
  );
  const elapsed = Math.round(performance.now() - started);

  console.table(results);
  const tally = results.reduce<Record<string, number>>((acc, r) => {
    acc[r.result] = (acc[r.result] ?? 0) + 1;
    return acc;
  }, {});

  const after = await call(`/api/events/${eventId}`);
  const event = after.body.event;
  console.log(`Finished in ${elapsed} ms. Outcome:`);
  for (const [result, count] of Object.entries(tally))
    console.log(`  ${result.padEnd(20)} ${count}`);
  console.log(
    `\nEvent now: capacity ${event.capacity}, registeredCount ${event.registeredCount}, places remaining ${event.placesRemaining}.`,
  );
  const ok = event.registeredCount <= event.capacity;
  console.log(
    ok
      ? "✔ Capacity was never exceeded."
      : "✘ Capacity exceeded! Run `npm run reconcile` and investigate.",
  );
  if (!ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`\n${err instanceof Error ? err.message : err}`);
  process.exitCode = 1;
});
