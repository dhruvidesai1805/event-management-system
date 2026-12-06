/**
 * Idempotent demo data: removes previous seed accounts (and everything they
 * own or registered for), then recreates them. Dates are relative to "now" so
 * the demo never goes stale.
 *
 * Seeding writes registeredCount directly (alongside the matching
 * registrations) because it builds fixtures, including past events, that the
 * services intentionally refuse to create. The final check asserts the counter
 * matches the real active registrations.
 */
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB, disconnectDB } from "@/lib/db";
import { zonedWallTimeToUtc } from "@/lib/time";
import { Event } from "@/models/Event";
import { Registration } from "@/models/Registration";
import { User } from "@/models/User";
import { hashPassword } from "@/services/authService";

const PASSWORD = "Password123!";

const ACCOUNTS = [
  { key: "olivia", name: "Olivia Organizer", email: "organizer1@example.com", role: "organizer" },
  { key: "omar", name: "Omar Organizer", email: "organizer2@example.com", role: "organizer" },
  { key: "ava", name: "Ava Attendee", email: "attendee1@example.com", role: "attendee" },
  { key: "ben", name: "Ben Attendee", email: "attendee2@example.com", role: "attendee" },
  { key: "chloe", name: "Chloe Attendee", email: "attendee3@example.com", role: "attendee" },
] as const;

type AccountKey = (typeof ACCOUNTS)[number]["key"];

/** A wall-clock time `days` from today in the given zone, converted to UTC. */
function inDays(days: number, time: string, timeZone: string): Date {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
  return zonedWallTimeToUtc(date, time, timeZone);
}

async function main() {
  await connectDB();
  console.log("Seeding database...");

  // 1. Remove previous seed data.
  const emails = ACCOUNTS.map((a) => a.email);
  const oldUsers = await User.find({ email: { $in: emails } }, { _id: 1 }).lean();
  const oldUserIds = oldUsers.map((u) => u._id);
  const oldEvents = await Event.find({ organizerId: { $in: oldUserIds } }, { _id: 1 }).lean();
  const oldEventIds = oldEvents.map((e) => e._id);
  await Registration.deleteMany({
    $or: [{ userId: { $in: oldUserIds } }, { eventId: { $in: oldEventIds } }],
  });
  await Event.deleteMany({ _id: { $in: oldEventIds } });
  await User.deleteMany({ _id: { $in: oldUserIds } });

  // 2. Accounts.
  const passwordHash = await hashPassword(PASSWORD);
  const created = await User.insertMany(
    ACCOUNTS.map(({ name, email, role }) => ({ name, email, role, passwordHash })),
  );
  const users = Object.fromEntries(ACCOUNTS.map((a, i) => [a.key, created[i]])) as Record<
    AccountKey,
    (typeof created)[number]
  >;

  // 3. Events.
  type Seed = {
    key: string;
    organizer: AccountKey;
    title: string;
    description: string;
    startsAt: Date;
    timeZone: string;
    location: string;
    capacity: number;
    status: "draft" | "published" | "canceled";
    attendees?: AccountKey[];
  };

  const seeds: Seed[] = [
    {
      key: "summit",
      organizer: "olivia",
      title: "Bengaluru Product Design Summit",
      description:
        "A full evening of talks and hands-on critiques with product designers from across India.\n\nExpect three short talks, a portfolio review corner, and plenty of time to meet other designers over chai and snacks.",
      startsAt: inDays(10, "18:00", "Asia/Kolkata"),
      timeZone: "Asia/Kolkata",
      location: "Indiranagar Community Hall, Bengaluru",
      capacity: 120,
      status: "published",
      attendees: ["ava", "ben"],
    },
    {
      key: "lastSeat",
      organizer: "olivia",
      title: "Chef's Table: One Seat Left",
      description:
        "An intimate tasting menu with a single seat available. Used in the demo to show that two people racing for the last place can never both get it.",
      startsAt: inDays(6, "19:30", "Europe/London"),
      timeZone: "Europe/London",
      location: "The Kitchen Loft, Shoreditch, London",
      capacity: 1,
      status: "published",
    },
    {
      key: "full",
      organizer: "olivia",
      title: "Sunrise Yoga on the Rooftop",
      description:
        "A calm, guided session as the sun comes up over the city. Mats provided. This session is fully booked.",
      startsAt: inDays(4, "06:30", "America/New_York"),
      timeZone: "America/New_York",
      location: "Skyline Terrace, Brooklyn, New York",
      capacity: 2,
      status: "published",
      attendees: ["ava", "ben"],
    },
    {
      key: "draft",
      organizer: "olivia",
      title: "Winter Hack Night (draft)",
      description: "An overnight build session. Still planning the schedule, so not published yet.",
      startsAt: inDays(30, "20:00", "Asia/Kolkata"),
      timeZone: "Asia/Kolkata",
      location: "Koramangala Makerspace, Bengaluru",
      capacity: 40,
      status: "draft",
    },
    {
      key: "canceled",
      organizer: "olivia",
      title: "Riverside Jazz Picnic",
      description:
        "An afternoon of live jazz by the river. Canceled because of the weather forecast; existing registrations are kept for the record.",
      startsAt: inDays(8, "15:00", "Europe/London"),
      timeZone: "Europe/London",
      location: "Southbank Lawn, London",
      capacity: 50,
      status: "canceled",
      attendees: ["ava", "chloe"],
    },
    {
      key: "past",
      organizer: "olivia",
      title: "Autumn Startup Mixer",
      description: "Founders, builders and investors meeting over drinks. This event has ended.",
      startsAt: inDays(-7, "18:30", "America/New_York"),
      timeZone: "America/New_York",
      location: "The Foundry, Manhattan, New York",
      capacity: 80,
      status: "published",
      attendees: ["ben"],
    },
    {
      key: "omarTalk",
      organizer: "omar",
      title: "Data Engineering Meetup: Streams at Scale",
      description:
        "Two deep-dive talks on building reliable streaming pipelines, followed by open Q&A.",
      startsAt: inDays(12, "18:00", "America/New_York"),
      timeZone: "America/New_York",
      location: "Union Square Tech Hub, New York",
      capacity: 60,
      status: "published",
      attendees: ["chloe"],
    },
    {
      key: "omarWorkshop",
      organizer: "omar",
      title: "Watercolour Workshop for Beginners",
      description:
        "Learn washes, layering and simple botanicals. All materials included; no experience needed.",
      startsAt: inDays(16, "11:00", "Europe/London"),
      timeZone: "Europe/London",
      location: "Camden Art Studio, London",
      capacity: 15,
      status: "published",
    },
    {
      key: "omarDraft",
      organizer: "omar",
      title: "Omar's Private Planning Session (draft)",
      description: "Owned by Omar. Olivia should never be able to view or edit this event.",
      startsAt: inDays(20, "10:00", "Asia/Kolkata"),
      timeZone: "Asia/Kolkata",
      location: "Online",
      capacity: 10,
      status: "draft",
    },
  ];

  const events: Record<string, mongoose.Types.ObjectId> = {};
  for (const seed of seeds) {
    const event = await Event.create({
      organizerId: users[seed.organizer]._id,
      title: seed.title,
      description: seed.description,
      startsAt: seed.startsAt,
      timeZone: seed.timeZone,
      location: seed.location,
      capacity: seed.capacity,
      status: seed.status,
      registeredCount: seed.attendees?.length ?? 0,
    });
    events[seed.key] = event._id;
    for (const attendee of seed.attendees ?? []) {
      await Registration.create({ eventId: event._id, userId: users[attendee]._id });
    }
  }

  // A canceled registration (history) for attendee 2.
  const canceledAt = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await Registration.create({
    eventId: events.omarWorkshop,
    userId: users.ben._id,
    status: "canceled",
    canceledAt,
  });

  // 4. Verify the counter matches reality.
  for (const [key, id] of Object.entries(events)) {
    const [event, active] = await Promise.all([
      Event.findById(id).lean(),
      Registration.countDocuments({ eventId: id, status: "active" }),
    ]);
    if (event?.registeredCount !== active) {
      throw new Error(`Seed mismatch for ${key}: ${event?.registeredCount} vs ${active}`);
    }
  }

  console.log("\nAccounts (password for all: %s)", PASSWORD);
  console.table(ACCOUNTS.map(({ name, email, role }) => ({ name, email, role })));
  console.log("Events:");
  console.table(
    seeds.map((s) => ({
      title: s.title,
      organizer: s.organizer,
      status: s.status,
      capacity: s.capacity,
      registered: s.attendees?.length ?? 0,
      id: events[s.key].toString(),
    })),
  );
  console.log("Seed complete.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
