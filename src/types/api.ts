// Response shapes shared by the API and the client. Plain types only.
import type { UserRole } from "@/models/roles";

export type EventStatus = "draft" | "published" | "canceled";

export type UserDTO = { id: string; name: string; email: string; role: UserRole };

export type EventDTO = {
  id: string;
  organizerId: string;
  organizerName: string | null;
  title: string;
  description: string;
  startsAt: string;
  timeZone: string;
  location: string;
  capacity: number;
  status: EventStatus;
  registeredCount: number;
  placesRemaining: number;
  isUpcoming: boolean;
  isStarted: boolean;
  isOpenForRegistration: boolean;
  createdAt: string;
  updatedAt: string;
};

export type OrganizerEventDTO = EventDTO & { activeRegistrations: number };

export type PublicEventDetailDTO = EventDTO & {
  myRegistration: { id: string; createdAt: string } | null;
};

export type PaginatedEventsDTO = {
  items: EventDTO[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

/**
 * upcoming: active registration for a published event that has not started.
 * event_canceled: the organizer canceled the event.
 * canceled: the attendee canceled their registration.
 * past: the event has started or ended.
 */
export type RegistrationCategory = "upcoming" | "event_canceled" | "canceled" | "past";

export type MyRegistrationDTO = {
  id: string;
  status: "active" | "canceled";
  createdAt: string;
  canceledAt: string | null;
  category: RegistrationCategory;
  event: EventDTO;
};

export type AttendeeRowDTO = {
  id: string;
  name: string;
  email: string;
  registeredAt: string;
  status: "active" | "canceled";
  canceledAt: string | null;
};
