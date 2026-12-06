import Link from "next/link";
import { CalendarDays, MapPin, UserRound } from "lucide-react";
import { AvailabilityBadge } from "@/components/event-badges";
import { eventSurface } from "@/components/event-art";
import { PlacesMeter } from "@/components/places-meter";
import { formatEventDateTime, formatEventParts } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { EventDTO } from "@/types/api";

export function EventCard({ event, elevated = false }: { event: EventDTO; elevated?: boolean }) {
  const parts = formatEventParts(event.startsAt, event.timeZone);
  return (
    <Link
      href={`/events/${event.id}`}
      className={cn(
        "group flex flex-col overflow-hidden rounded-card border border-hairline bg-white transition-[color,border-color,box-shadow,translate] duration-300 hover:border-border-strong focus-visible:ring-3 focus-visible:ring-info-border/30 focus-visible:outline-none",
        elevated && "shadow-3d hover:shadow-3d-lg motion-safe:hover:-translate-y-1",
      )}
    >
      <div
        className="flex items-start justify-between p-4"
        style={{ background: eventSurface(event.id) }}
      >
        <div className="flex size-16 flex-col items-center justify-center rounded-card bg-white">
          <span className="text-caption text-muted-foreground uppercase">{parts.month}</span>
          <span className="font-heading text-display-md leading-none text-ink">{parts.day}</span>
        </div>
        <AvailabilityBadge event={event} />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="text-title-sm line-clamp-2 text-ink group-hover:underline">{event.title}</h3>
        <div className="space-y-1.5 text-body-md text-muted-foreground">
          <p className="flex items-center gap-2">
            <CalendarDays className="size-4 shrink-0" />
            <span>{formatEventDateTime(event.startsAt, event.timeZone)}</span>
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="size-4 shrink-0" />
            <span className="line-clamp-1">{event.location}</span>
          </p>
          {event.organizerName && (
            <p className="flex items-center gap-2">
              <UserRound className="size-4 shrink-0" />
              <span>by {event.organizerName}</span>
            </p>
          )}
        </div>
        <PlacesMeter
          className="mt-auto pt-2"
          capacity={event.capacity}
          registered={event.registeredCount}
        />
      </div>
    </Link>
  );
}
