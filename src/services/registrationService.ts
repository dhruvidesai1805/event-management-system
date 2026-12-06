import mongoose, { type ClientSession } from "mongoose";
import { connectDB } from "@/lib/db";
import { AppError, errors } from "@/lib/errors";
import { isStarted } from "@/lib/event-rules";
import type { SessionUser } from "@/lib/auth";
import { Event } from "@/models/Event";
import { Registration } from "@/models/Registration";
import { User } from "@/models/User";
import { isDuplicateKeyError } from "@/services/authService";
import { serializeEvent } from "@/services/serializers";
import type { MyRegistrationDTO, RegistrationCategory } from "@/types/api";

/**
 * The driver's `withTransaction` already retries TransientTransactionError
 * (e.g. write conflicts when many people race for the same event document)
 * until its internal time limit. This outer loop is a small, bounded safety
 * net for the rare case where that limit is reached under heavy contention.
 */
const MAX_TRANSACTION_ATTEMPTS = 3;

function hasErrorLabel(err: unknown, label: string): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "hasErrorLabel" in err &&
    typeof (err as { hasErrorLabel: unknown }).hasErrorLabel === "function" &&
    (err as { hasErrorLabel: (l: string) => boolean }).hasErrorLabel(label)
  );
}

async function runInTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  await connectDB();
  for (let attempt = 1; ; attempt++) {
    const session = await mongoose.startSession();
    try {
      let result: T | undefined;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result as T;
    } catch (err) {
      const retryable =
        hasErrorLabel(err, "TransientTransactionError") ||
        hasErrorLabel(err, "UnknownTransactionCommitResult");
      if (!retryable || attempt >= MAX_TRANSACTION_ATTEMPTS) {
        if (retryable) {
          throw new AppError("TRANSACTION_FAILED", 409, "The server was busy. Please try again.");
        }
        throw err;
      }
      // Jittered backoff so retrying requests don't collide again in lockstep.
      await new Promise((r) => setTimeout(r, 20 * attempt + Math.random() * 30));
    } finally {
      await session.endSession();
    }
  }
}

/**
 * Registers an attendee for an event.
 *
 * Integrity relies on three layers working together inside one transaction:
 * 1. A conditional `$inc` that only matches while `registeredCount < capacity`
 *    (and the event is published and upcoming). MongoDB applies the filter and
 *    the increment atomically on the document, so two requests for the last
 *    place cannot both match: one wins, the other sees the incremented value
 *    (or a write conflict and is retried, then fails to match).
 * 2. Inserting the registration in the same transaction.
 * 3. The partial unique index on (eventId, userId) where status = "active".
 *    A duplicate throws 11000, which aborts the transaction and rolls back the
 *    increment from step 1, so the counter never drifts.
 */
export async function register(user: SessionUser, eventId: mongoose.Types.ObjectId) {
  return runInTransaction(async (session) => {
    const now = new Date();
    const event = await Event.findOneAndUpdate(
      {
        _id: eventId,
        status: "published",
        startsAt: { $gt: now },
        $expr: { $lt: ["$registeredCount", "$capacity"] },
      },
      { $inc: { registeredCount: 1 } },
      { session, returnDocument: "after" },
    ).lean();

    if (!event) {
      throw await explainRegistrationFailure(user, eventId, now, session);
    }

    try {
      const [registration] = await Registration.create(
        [{ eventId, userId: user.id, status: "active" }],
        { session },
      );
      return {
        id: registration._id.toString(),
        eventId: eventId.toString(),
        status: registration.status,
        createdAt: registration.createdAt.toISOString(),
        placesRemaining: Math.max(0, event.capacity - event.registeredCount),
      };
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new AppError("ALREADY_REGISTERED", 409, "You're already registered for this event.");
      }
      throw err;
    }
  });
}

/** Follow-up read that turns "the conditional update matched nothing" into a precise code. */
async function explainRegistrationFailure(
  user: SessionUser,
  eventId: mongoose.Types.ObjectId,
  now: Date,
  session: ClientSession,
): Promise<AppError> {
  const event = await Event.findById(eventId).session(session).lean();
  if (!event || event.status === "draft") {
    return new AppError("EVENT_NOT_AVAILABLE", 404, "This event is not available.");
  }
  if (event.status === "canceled") {
    return new AppError("EVENT_CANCELED", 409, "This event has been canceled.");
  }
  if (isStarted(event, now)) {
    return new AppError("EVENT_STARTED", 409, "This event has already started.");
  }
  // A full event the user already holds a place in is reported as a duplicate,
  // which is the more useful answer for them.
  const existing = await Registration.exists({
    eventId,
    userId: user.id,
    status: "active",
  }).session(session);
  if (existing) {
    return new AppError("ALREADY_REGISTERED", 409, "You're already registered for this event.");
  }
  return new AppError("EVENT_FULL", 409, "This event is full.", {
    capacity: event.capacity,
  });
}

/**
 * Cancels the attendee's own registration and releases its place exactly once.
 * The status flip is conditional on `status: "active"`, so a second cancel (or
 * two concurrent cancels) can only ever match once and decrement once.
 */
export async function cancel(user: SessionUser, registrationId: mongoose.Types.ObjectId) {
  return runInTransaction(async (session) => {
    const now = new Date();
    const existing = await Registration.findOne({ _id: registrationId, userId: user.id })
      .session(session)
      .lean();
    if (!existing) throw errors.notFound("Registration not found.");
    if (existing.status === "canceled") {
      throw new AppError("ALREADY_CANCELED", 409, "This registration was already canceled.");
    }

    const event = await Event.findById(existing.eventId).session(session).lean();
    if (event && isStarted(event, now)) {
      throw new AppError(
        "EVENT_STARTED",
        409,
        "This event has already started, so the registration can't be canceled.",
      );
    }

    const canceled = await Registration.findOneAndUpdate(
      { _id: registrationId, userId: user.id, status: "active" },
      { $set: { status: "canceled", canceledAt: now } },
      { session, returnDocument: "after" },
    ).lean();
    if (!canceled) {
      throw new AppError("ALREADY_CANCELED", 409, "This registration was already canceled.");
    }

    await Event.updateOne(
      { _id: canceled.eventId, registeredCount: { $gt: 0 } },
      { $inc: { registeredCount: -1 } },
      { session },
    );

    return {
      id: canceled._id.toString(),
      eventId: canceled.eventId.toString(),
      status: canceled.status,
      canceledAt: now.toISOString(),
    };
  });
}

function categorize(
  status: "active" | "canceled",
  event: { status: string; startsAt: Date },
  now: Date,
): RegistrationCategory {
  if (event.status === "canceled") return "event_canceled";
  if (status === "canceled") return "canceled";
  if (isStarted(event, now)) return "past";
  return "upcoming";
}

export async function listMyRegistrations(user: SessionUser): Promise<MyRegistrationDTO[]> {
  await connectDB();
  const now = new Date();
  const registrations = await Registration.find({ userId: user.id })
    .sort({ createdAt: -1 })
    .populate({
      path: "eventId",
      populate: { path: "organizerId", select: "name", model: User },
    })
    .lean();

  return registrations
    .filter((r) => r.eventId && typeof r.eventId === "object" && "title" in r.eventId)
    .map((r) => {
      const event = r.eventId as unknown as Parameters<typeof serializeEvent>[0];
      return {
        id: r._id.toString(),
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        canceledAt: r.canceledAt ? r.canceledAt.toISOString() : null,
        category: categorize(r.status, event, now),
        event: serializeEvent(event, now),
      };
    })
    .sort((a, b) => {
      // Upcoming first, soonest first; everything else most recent first.
      if (a.category === "upcoming" && b.category === "upcoming") {
        return a.event.startsAt.localeCompare(b.event.startsAt);
      }
      if (a.category === "upcoming") return -1;
      if (b.category === "upcoming") return 1;
      return b.event.startsAt.localeCompare(a.event.startsAt);
    });
}
