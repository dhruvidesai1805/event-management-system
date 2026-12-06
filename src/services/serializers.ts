import type mongoose from "mongoose";
import { isOpenForRegistration, isStarted, isUpcoming, placesRemaining } from "@/lib/event-rules";
import type { EventDoc } from "@/models/Event";
import type { EventDTO, OrganizerEventDTO } from "@/types/api";

type EventLike = EventDoc & {
  createdAt: Date;
  updatedAt: Date;
  organizerId: mongoose.Types.ObjectId | { _id: mongoose.Types.ObjectId; name?: string };
};

export function serializeEvent(event: EventLike, now = new Date()): EventDTO {
  const organizer = event.organizerId as
    mongoose.Types.ObjectId | { _id: mongoose.Types.ObjectId; name?: string };
  const populated = typeof organizer === "object" && organizer !== null && "name" in organizer;
  return {
    id: event._id.toString(),
    organizerId: populated ? organizer._id.toString() : organizer.toString(),
    organizerName: populated ? (organizer.name ?? null) : null,
    title: event.title,
    description: event.description,
    startsAt: event.startsAt.toISOString(),
    timeZone: event.timeZone,
    location: event.location,
    capacity: event.capacity,
    status: event.status,
    registeredCount: event.registeredCount,
    placesRemaining: placesRemaining(event),
    isUpcoming: isUpcoming(event, now),
    isStarted: isStarted(event, now),
    isOpenForRegistration: isOpenForRegistration(event, now),
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export function serializeOrganizerEvent(event: EventLike, now = new Date()): OrganizerEventDTO {
  // registeredCount is kept equal to the number of active registrations by
  // registrationService (verified by tests and `npm run reconcile`).
  return { ...serializeEvent(event, now), activeRegistrations: event.registeredCount };
}
