"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { eventKeys } from "@/hooks/useEvents";
import type { AttendeeRowDTO, OrganizerEventDTO } from "@/types/api";

type EventPayload = {
  title: string;
  description: string;
  startsAt: string;
  timeZone: string;
  location: string;
  capacity: number;
};

export const organizerKeys = {
  all: ["organizer"] as const,
  events: ["organizer", "events"] as const,
  event: (id: string) => ["organizer", "events", id] as const,
  registrations: (id: string) => ["organizer", "events", id, "registrations"] as const,
};

export function useOrganizerEvents(enabled = true) {
  return useQuery({
    queryKey: organizerKeys.events,
    queryFn: async () =>
      (await apiFetch<{ events: OrganizerEventDTO[] }>("/api/organizer/events")).events,
    enabled,
  });
}

export function useOrganizerEvent(id: string, enabled = true) {
  return useQuery({
    queryKey: organizerKeys.event(id),
    queryFn: async () =>
      (await apiFetch<{ event: OrganizerEventDTO }>(`/api/organizer/events/${id}`)).event,
    enabled,
    retry: (count, err) => (err as { status?: number }).status !== 404 && count < 2,
  });
}

export function useEventRegistrations(id: string, enabled = true) {
  return useQuery({
    queryKey: organizerKeys.registrations(id),
    queryFn: async () =>
      (
        await apiFetch<{ registrations: AttendeeRowDTO[] }>(
          `/api/organizer/events/${id}/registrations`,
        )
      ).registrations,
    enabled,
    retry: (count, err) => (err as { status?: number }).status !== 404 && count < 2,
  });
}

function useInvalidateOrganizerData() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: organizerKeys.all }),
      qc.invalidateQueries({ queryKey: eventKeys.all }),
    ]);
}

export function useCreateEvent() {
  const invalidate = useInvalidateOrganizerData();
  return useMutation({
    mutationFn: (payload: EventPayload) =>
      apiFetch<{ event: OrganizerEventDTO }>("/api/organizer/events", {
        method: "POST",
        body: payload,
      }),
    onSuccess: invalidate,
  });
}

export function useUpdateEvent(id: string) {
  const invalidate = useInvalidateOrganizerData();
  return useMutation({
    mutationFn: (payload: Partial<EventPayload>) =>
      apiFetch<{ event: OrganizerEventDTO }>(`/api/organizer/events/${id}`, {
        method: "PATCH",
        body: payload,
      }),
    onSuccess: invalidate,
  });
}

export function useEventAction(action: "publish" | "cancel") {
  const invalidate = useInvalidateOrganizerData();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ event: OrganizerEventDTO }>(`/api/organizer/events/${id}/${action}`, {
        method: "POST",
      }),
    onSettled: invalidate,
  });
}
