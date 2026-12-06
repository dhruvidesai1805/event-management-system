import type mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { AppError, errors } from "@/lib/errors";
import { isStarted } from "@/lib/event-rules";
import type { SessionUser } from "@/lib/auth";
import { Event } from "@/models/Event";
import { Registration } from "@/models/Registration";
import { User } from "@/models/User";
import { serializeEvent, serializeOrganizerEvent } from "@/services/serializers";
import type {
  AttendeeRowDTO,
  OrganizerEventDTO,
  PaginatedEventsDTO,
  PublicEventDetailDTO,
} from "@/types/api";
import type { EventListQuery } from "@/validators/common";
import type { CreateEventInput, UpdateEventInput } from "@/validators/event";

const EVENT_NOT_FOUND = "Event not found.";

function startsAtMustBeFuture(startsAt: Date, now: Date) {
  if (startsAt.getTime() <= now.getTime()) {
    throw errors.validation(
      { startsAt: ["Start time must be in the future"] },
      "Start time must be in the future.",
    );
  }
}

/** Loads an event owned by the user, or 404 (never revealing other organizers' events). */
async function findOwnedEvent(user: SessionUser, eventId: mongoose.Types.ObjectId) {
  const event = await Event.findOne({ _id: eventId, organizerId: user.id });
  if (!event) throw errors.notFound(EVENT_NOT_FOUND);
  return event;
}

// ---------------------------------------------------------------------------
// Organizer operations. Every query is scoped by organizerId from the session.
// ---------------------------------------------------------------------------

export async function createEvent(
  user: SessionUser,
  input: CreateEventInput,
): Promise<OrganizerEventDTO> {
  await connectDB();
  const now = new Date();
  startsAtMustBeFuture(input.startsAt, now);
  const event = await Event.create({
    ...input,
    organizerId: user.id,
    status: "draft",
    registeredCount: 0,
  });
  return serializeOrganizerEvent(event.toObject(), now);
}

export async function listOrganizerEvents(user: SessionUser): Promise<OrganizerEventDTO[]> {
  await connectDB();
  const now = new Date();
  const events = await Event.find({ organizerId: user.id }).sort({ startsAt: -1 }).lean();
  return events.map((e) => serializeOrganizerEvent(e, now));
}

export async function getOrganizerEvent(
  user: SessionUser,
  eventId: mongoose.Types.ObjectId,
): Promise<OrganizerEventDTO> {
  await connectDB();
  const event = await findOwnedEvent(user, eventId);
  return serializeOrganizerEvent(event.toObject());
}

/**
 * Edits an event the organizer owns.
 *
 * Editable: drafts (any time) and published events that have not started.
 * Canceled events and started published events are read-only.
 *
 * The capacity guard lives in the update filter itself
 * (`registeredCount <= newCapacity`), so the check and the write are one
 * atomic operation: a registration that lands between a separate read and
 * write can never push the event over its new capacity.
 */
export async function updateEvent(
  user: SessionUser,
  eventId: mongoose.Types.ObjectId,
  input: UpdateEventInput,
): Promise<OrganizerEventDTO> {
  await connectDB();
  const now = new Date();
  if (input.startsAt) startsAtMustBeFuture(input.startsAt, now);

  const filter: Record<string, unknown> = {
    _id: eventId,
    organizerId: user.id,
    $or: [{ status: "draft" }, { status: "published", startsAt: { $gt: now } }],
  };
  if (input.capacity !== undefined) {
    filter.registeredCount = { $lte: input.capacity };
  }

  const updated = await Event.findOneAndUpdate(
    filter,
    { $set: input },
    { returnDocument: "after", runValidators: true },
  ).lean();
  if (updated) return serializeOrganizerEvent(updated, now);

  // The conditional update matched nothing: work out exactly why.
  const current = await findOwnedEvent(user, eventId);
  if (current.status === "canceled") {
    throw new AppError("EVENT_CANCELED", 409, "Canceled events can't be edited.");
  }
  if (current.status === "published" && isStarted(current, now)) {
    throw new AppError("EVENT_STARTED", 409, "This event has started and can no longer be edited.");
  }
  if (input.capacity !== undefined && current.registeredCount > input.capacity) {
    throw new AppError(
      "CAPACITY_BELOW_REGISTRATIONS",
      409,
      `Capacity can't be lower than the ${current.registeredCount} active registration${
        current.registeredCount === 1 ? "" : "s"
      }.`,
      {
        currentCount: current.registeredCount,
        requestedCapacity: input.capacity,
        fieldErrors: {
          capacity: [`Must be at least ${current.registeredCount} (current registrations)`],
        },
      },
    );
  }
  // State changed between the update and the follow-up read; ask to retry.
  throw new AppError("TRANSACTION_FAILED", 409, "The event changed while saving. Please retry.");
}

/** draft -> published. Requires a future start time. */
export async function publishEvent(
  user: SessionUser,
  eventId: mongoose.Types.ObjectId,
): Promise<OrganizerEventDTO> {
  await connectDB();
  const now = new Date();
  const updated = await Event.findOneAndUpdate(
    { _id: eventId, organizerId: user.id, status: "draft", startsAt: { $gt: now } },
    { $set: { status: "published" } },
    { returnDocument: "after" },
  ).lean();
  if (updated) return serializeOrganizerEvent(updated, now);

  const current = await findOwnedEvent(user, eventId);
  if (current.status === "published") {
    throw new AppError("INVALID_STATUS_TRANSITION", 409, "This event is already published.");
  }
  if (current.status === "canceled") {
    throw new AppError("INVALID_STATUS_TRANSITION", 409, "Canceled events can't be published.");
  }
  throw new AppError(
    "EVENT_STARTED",
    409,
    "The start time has passed. Choose a future date before publishing.",
  );
}

/**
 * draft -> canceled, or published -> canceled before the event starts.
 * Active registrations are intentionally kept (history), see DECISIONS.md.
 */
export async function cancelEvent(
  user: SessionUser,
  eventId: mongoose.Types.ObjectId,
): Promise<OrganizerEventDTO> {
  await connectDB();
  const now = new Date();
  const updated = await Event.findOneAndUpdate(
    {
      _id: eventId,
      organizerId: user.id,
      $or: [{ status: "draft" }, { status: "published", startsAt: { $gt: now } }],
    },
    { $set: { status: "canceled" } },
    { returnDocument: "after" },
  ).lean();
  if (updated) return serializeOrganizerEvent(updated, now);

  const current = await findOwnedEvent(user, eventId);
  if (current.status === "canceled") {
    throw new AppError("INVALID_STATUS_TRANSITION", 409, "This event is already canceled.");
  }
  throw new AppError("EVENT_STARTED", 409, "This event has started and can no longer be canceled.");
}

export async function listEventRegistrations(
  user: SessionUser,
  eventId: mongoose.Types.ObjectId,
): Promise<AttendeeRowDTO[]> {
  await connectDB();
  await findOwnedEvent(user, eventId);
  const registrations = await Registration.find({ eventId })
    .sort({ createdAt: 1 })
    .populate<{ userId: { _id: mongoose.Types.ObjectId; name: string; email: string } | null }>(
      "userId",
      "name email",
    )
    .lean();
  return registrations.map((r) => ({
    id: r._id.toString(),
    name: r.userId?.name ?? "Deleted user",
    email: r.userId?.email ?? "",
    registeredAt: r.createdAt.toISOString(),
    status: r.status,
    canceledAt: r.canceledAt ? r.canceledAt.toISOString() : null,
  }));
}

// ---------------------------------------------------------------------------
// Public discovery
// ---------------------------------------------------------------------------

export async function listPublishedEvents({
  page,
  limit,
  from,
  to,
}: EventListQuery): Promise<PaginatedEventsDTO> {
  await connectDB();
  const now = new Date();
  // Always upcoming only; an optional window narrows it further (calendar view).
  const startsAt: { $gt?: Date; $gte?: Date; $lt?: Date } =
    from && from > now ? { $gte: from } : { $gt: now };
  if (to) startsAt.$lt = to;
  const filter = { status: "published" as const, startsAt };
  const [events, total] = await Promise.all([
    Event.find(filter)
      .sort({ startsAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("organizerId", "name", User)
      .lean(),
    Event.countDocuments(filter),
  ]);
  return {
    items: events.map((e) => serializeEvent(e, now)),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

/**
 * Public detail. Drafts are 404 (indistinguishable from a missing event).
 * Canceled and past events stay viewable by direct URL; the flags on the DTO
 * tell the UI that registration is closed.
 */
export async function getPublicEvent(
  eventId: mongoose.Types.ObjectId,
  viewer: SessionUser | null,
): Promise<PublicEventDetailDTO> {
  await connectDB();
  const now = new Date();
  const event = await Event.findOne({ _id: eventId, status: { $in: ["published", "canceled"] } })
    .populate("organizerId", "name", User)
    .lean();
  if (!event) throw errors.notFound(EVENT_NOT_FOUND);

  let myRegistration: PublicEventDetailDTO["myRegistration"] = null;
  if (viewer?.role === "attendee") {
    const reg = await Registration.findOne({
      eventId,
      userId: viewer.id,
      status: "active",
    }).lean();
    if (reg) myRegistration = { id: reg._id.toString(), createdAt: reg.createdAt.toISOString() };
  }
  return { ...serializeEvent(event, now), myRegistration };
}
