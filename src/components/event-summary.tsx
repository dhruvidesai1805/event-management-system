import { CalendarDays, MapPin, Users } from "lucide-react";
import { formatEventDateTime } from "@/lib/time";
import type { EventDTO } from "@/types/api";

/** Compact event facts shown inside confirmation dialogs. */
export function EventSummary({
  event,
  capacityLabel,
}: {
  event: Pick<EventDTO, "title" | "startsAt" | "timeZone" | "location">;
  capacityLabel: string;
}) {
  return (
    <div className="rounded-sm border border-hairline bg-surface-soft p-3 text-body-md">
      <p className="font-medium text-ink">{event.title}</p>
      <dl className="mt-2 space-y-1.5 text-muted-foreground">
        <div className="flex items-start gap-2">
          <dt className="sr-only">When</dt>
          <CalendarDays className="mt-0.5 size-4 shrink-0" />
          <dd>{formatEventDateTime(event.startsAt, event.timeZone)}</dd>
        </div>
        <div className="flex items-start gap-2">
          <dt className="sr-only">Where</dt>
          <MapPin className="mt-0.5 size-4 shrink-0" />
          <dd>{event.location}</dd>
        </div>
        <div className="flex items-start gap-2">
          <dt className="sr-only">Places</dt>
          <Users className="mt-0.5 size-4 shrink-0" />
          <dd>{capacityLabel}</dd>
        </div>
      </dl>
    </div>
  );
}
