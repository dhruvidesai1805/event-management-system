import { z } from "zod";
import mongoose from "mongoose";
import { errors } from "@/lib/errors";

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type Pagination = z.infer<typeof paginationSchema>;

const MAX_RANGE_DAYS = 62;

/**
 * Public listing query: pagination plus an optional [from, to) window, used by
 * the calendar view to fetch exactly the visible month.
 */
export const eventListQuerySchema = paginationSchema
  .extend({
    from: z.iso
      .datetime({ offset: true })
      .transform((v) => new Date(v))
      .optional(),
    to: z.iso
      .datetime({ offset: true })
      .transform((v) => new Date(v))
      .optional(),
  })
  .refine((q) => !q.from || !q.to || q.to > q.from, {
    message: "'to' must be after 'from'",
    path: ["to"],
  })
  .refine(
    (q) => !q.from || !q.to || q.to.getTime() - q.from.getTime() <= MAX_RANGE_DAYS * 86_400_000,
    { message: `The date range can be at most ${MAX_RANGE_DAYS} days`, path: ["to"] },
  );

export type EventListQuery = z.infer<typeof eventListQuerySchema>;

/**
 * Validates a route id. Malformed ids are treated as "not found" (404)
 * rather than a server error, and without revealing anything else.
 */
export function parseObjectId(id: string, message = "Not found."): mongoose.Types.ObjectId {
  if (!mongoose.Types.ObjectId.isValid(id) || !/^[a-f\d]{24}$/i.test(id)) {
    throw errors.notFound(message);
  }
  return new mongoose.Types.ObjectId(id);
}
