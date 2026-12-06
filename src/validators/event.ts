import { z } from "zod";
import { isValidTimeZone, zonedWallTimeToUtc } from "@/lib/time";

// Field schemas shared by the API (JSON payload) and the client form.
export const titleSchema = z
  .string({ error: "Title is required" })
  .trim()
  .min(3, "Title must be at least 3 characters")
  .max(150, "Title must be at most 150 characters");

export const descriptionSchema = z
  .string({ error: "Description is required" })
  .trim()
  .min(1, "Description is required")
  .max(5000, "Description must be at most 5000 characters");

export const locationSchema = z
  .string({ error: "Location is required" })
  .trim()
  .min(1, "Location is required")
  .max(250, "Location must be at most 250 characters");

export const capacitySchema = z
  .number({ error: "Capacity must be a number" })
  .int("Capacity must be a whole number")
  .min(1, "Capacity must be at least 1");

export const timeZoneSchema = z
  .string({ error: "Time zone is required" })
  .refine(isValidTimeZone, "Choose a valid time zone");

export const startsAtSchema = z.iso
  .datetime({ offset: true, error: "Start time must be an ISO 8601 date-time" })
  .transform((value) => new Date(value));

/** API payload for POST /api/organizer/events. */
export const createEventSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  startsAt: startsAtSchema,
  timeZone: timeZoneSchema,
  location: locationSchema,
  capacity: capacitySchema,
});

/** API payload for PATCH /api/organizer/events/:id (any subset of fields). */
export const updateEventSchema = createEventSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

/**
 * Client form: the organizer enters a local wall-clock date and time plus an
 * IANA zone. We convert to a UTC instant before sending, never a naive time.
 */
export const eventFormSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Choose a time"),
  timeZone: timeZoneSchema,
  location: locationSchema,
  capacity: z.coerce
    .number({ error: "Capacity must be a number" })
    .int("Capacity must be a whole number")
    .min(1, "Capacity must be at least 1"),
});

export type EventFormValues = z.input<typeof eventFormSchema>;
export type EventFormParsed = z.output<typeof eventFormSchema>;

export function eventFormToPayload(values: EventFormParsed) {
  return {
    title: values.title,
    description: values.description,
    startsAt: zonedWallTimeToUtc(values.date, values.time, values.timeZone).toISOString(),
    timeZone: values.timeZone,
    location: values.location,
    capacity: values.capacity,
  };
}
