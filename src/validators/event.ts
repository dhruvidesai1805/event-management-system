import { z } from "zod";
import { isValidTimeZone, zonedWallTimeToUtc } from "@/lib/time";
import { missingOr, requiredText } from "@/validators/required";

// Field schemas shared by the API (JSON payload) and the client form.
// Empty fields always read "<Label> is required" (see requiredText).
export const titleSchema = requiredText("Title")
  .min(3, "Title must be at least 3 characters")
  .max(150, "Title must be at most 150 characters");

export const descriptionSchema = requiredText("Description").max(
  5000,
  "Description must be at most 5000 characters",
);

export const locationSchema = requiredText("Location").max(
  250,
  "Location must be at most 250 characters",
);

export const capacitySchema = z
  .number({ error: missingOr("Capacity", "Capacity must be a number") })
  .int("Capacity must be a whole number")
  .min(1, "Capacity must be at least 1");

export const timeZoneSchema = requiredText("Time zone").refine(
  isValidTimeZone,
  "Choose a valid time zone",
);

export const startsAtSchema = z.iso
  .datetime({
    offset: true,
    error: missingOr("Start time", "Start time must be an ISO 8601 date-time"),
  })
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
  date: requiredText("Date").regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
  time: requiredText("Start time").regex(/^\d{2}:\d{2}$/, "Enter a valid time"),
  timeZone: timeZoneSchema,
  location: locationSchema,
  // The number input gives a string; an empty one must not coerce to 0.
  capacity: requiredText("Capacity").pipe(
    z.coerce
      .number<string>({ error: "Capacity must be a number" })
      .int("Capacity must be a whole number")
      .min(1, "Capacity must be at least 1"),
  ),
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
