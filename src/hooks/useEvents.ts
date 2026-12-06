"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { MyRegistrationDTO, PaginatedEventsDTO, PublicEventDetailDTO } from "@/types/api";

export const eventKeys = {
  all: ["events"] as const,
  list: (page: number) => ["events", "list", page] as const,
  range: (from: string, to: string) => ["events", "range", from, to] as const,
  detail: (id: string) => ["events", "detail", id] as const,
  mine: ["me", "registrations"] as const,
};

export function useEvents(page: number, limit = 12) {
  return useQuery({
    queryKey: eventKeys.list(page),
    queryFn: () => apiFetch<PaginatedEventsDTO>(`/api/events?page=${page}&limit=${limit}`),
    placeholderData: keepPreviousData,
  });
}

/** Published upcoming events inside a date window (the calendar view). */
export function useEventsInRange(range: { from: string; to: string } | null) {
  return useQuery({
    queryKey: eventKeys.range(range?.from ?? "", range?.to ?? ""),
    queryFn: () =>
      apiFetch<PaginatedEventsDTO>(
        `/api/events?limit=50&from=${encodeURIComponent(range!.from)}&to=${encodeURIComponent(range!.to)}`,
      ),
    enabled: range !== null,
    placeholderData: keepPreviousData,
  });
}

export function useEvent(id: string) {
  return useQuery({
    queryKey: eventKeys.detail(id),
    queryFn: async () =>
      (await apiFetch<{ event: PublicEventDetailDTO }>(`/api/events/${id}`)).event,
    retry: (count, err) => (err as { status?: number }).status !== 404 && count < 2,
  });
}

export function useMyRegistrations(enabled = true) {
  return useQuery({
    queryKey: eventKeys.mine,
    queryFn: async () =>
      (await apiFetch<{ registrations: MyRegistrationDTO[] }>("/api/me/registrations"))
        .registrations,
    enabled,
  });
}

/** Register/cancel change places remaining everywhere, so refresh all event views. */
function useInvalidateEventData() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: eventKeys.all }),
      qc.invalidateQueries({ queryKey: eventKeys.mine }),
    ]);
}

export function useRegister() {
  const invalidate = useInvalidateEventData();
  return useMutation({
    mutationFn: (eventId: string) =>
      apiFetch<{ registration: { id: string } }>(`/api/events/${eventId}/register`, {
        method: "POST",
      }),
    onSettled: invalidate,
  });
}

export function useCancelRegistration() {
  const invalidate = useInvalidateEventData();
  return useMutation({
    mutationFn: (registrationId: string) =>
      apiFetch<{ registration: { id: string } }>(`/api/registrations/${registrationId}`, {
        method: "DELETE",
      }),
    onSettled: invalidate,
  });
}
