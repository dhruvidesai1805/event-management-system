import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { NextRequest } from "next/server";
import type { SessionUser } from "@/lib/auth";
import { signSession } from "@/lib/session";
import { Event } from "@/models/Event";
import { Registration } from "@/models/Registration";
import { User } from "@/models/User";
import type { UserRole } from "@/models/roles";

// One hash reused for every fixture user keeps tests fast (bcrypt is slow on purpose).
const PASSWORD = "Password123!";
const passwordHash = bcrypt.hashSync(PASSWORD, 4);

let counter = 0;

export async function createUser(role: UserRole, name?: string): Promise<SessionUser> {
  counter += 1;
  const user = await User.create({
    name: name ?? `${role} ${counter}`,
    email: `${role}${counter}-${Date.now()}@test.local`,
    passwordHash,
    role,
  });
  return { id: user._id.toString(), name: user.name, email: user.email, role: user.role };
}

export async function createUsers(role: UserRole, count: number): Promise<SessionUser[]> {
  const docs = await User.insertMany(
    Array.from({ length: count }, () => {
      counter += 1;
      return {
        name: `${role} ${counter}`,
        email: `${role}${counter}-${Date.now()}@test.local`,
        passwordHash,
        role,
      };
    }),
  );
  return docs.map((u) => ({ id: u._id.toString(), name: u.name, email: u.email, role: u.role }));
}

const HOUR = 60 * 60 * 1000;

export async function createEvent(
  organizer: SessionUser,
  overrides: Partial<{
    title: string;
    status: "draft" | "published" | "canceled";
    capacity: number;
    startsAt: Date;
    registeredCount: number;
  }> = {},
) {
  const event = await Event.create({
    organizerId: organizer.id,
    title: overrides.title ?? "Test event",
    description: "A test event",
    startsAt: overrides.startsAt ?? new Date(Date.now() + 48 * HOUR),
    timeZone: "Asia/Kolkata",
    location: "Test venue",
    capacity: overrides.capacity ?? 10,
    status: overrides.status ?? "published",
    registeredCount: overrides.registeredCount ?? 0,
  });
  return event;
}

export function pastDate() {
  return new Date(Date.now() - 2 * HOUR);
}

export async function activeCount(eventId: mongoose.Types.ObjectId | string) {
  return Registration.countDocuments({ eventId, status: "active" });
}

export async function registeredCountOf(eventId: mongoose.Types.ObjectId | string) {
  const event = await Event.findById(eventId).lean();
  return event?.registeredCount;
}

/** Builds a request carrying a real signed session cookie for the given user. */
export async function makeRequest(
  url: string,
  init: { method?: string; user?: SessionUser | null; body?: unknown } = {},
) {
  const headers = new Headers({ "content-type": "application/json" });
  if (init.user) {
    const token = await signSession({ sub: init.user.id, role: init.user.role });
    headers.set("cookie", `event_session=${token}`);
  }
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

export function ctx<T extends Record<string, string>>(params: T) {
  return { params: Promise.resolve(params) };
}

export async function json(response: Response) {
  return (await response.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

/** Settles a service call into either its value or its error code. */
export async function outcome<T>(
  promise: Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; code: string }> {
  try {
    return { ok: true, value: await promise };
  } catch (err) {
    return { ok: false, code: (err as { code?: string }).code ?? String(err) };
  }
}
