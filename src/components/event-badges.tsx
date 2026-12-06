import { Ban, CheckCircle2, Clock, FileEdit, Flame, History, Radio } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { EventDTO, EventStatus, RegistrationCategory } from "@/types/api";

// Semantic tag colours from the design palette (no ad-hoc accent colours).
const tone = {
  success: "border-success-border bg-white text-success",
  info: "border-info-border bg-white text-info",
  warning: "border-mustard bg-cream text-ink",
  danger: "border-coral/40 bg-white text-coral",
  neutral: "border-hairline bg-white text-muted-foreground",
  dark: "border-transparent bg-ink text-white",
};

const statusStyles: Record<EventStatus, string> = {
  draft: tone.warning,
  published: tone.success,
  canceled: tone.danger,
};

const statusIcons = { draft: FileEdit, published: Radio, canceled: Ban };

export function EventStatusBadge({
  status,
  className,
}: {
  status: EventStatus;
  className?: string;
}) {
  const Icon = statusIcons[status];
  return (
    <Badge variant="outline" className={cn("capitalize", statusStyles[status], className)}>
      <Icon data-icon="inline-start" />
      {status}
    </Badge>
  );
}

/** The single badge that best describes availability for attendees. */
export function AvailabilityBadge({ event }: { event: EventDTO }) {
  if (event.status === "canceled") {
    return (
      <Badge variant="outline" className={tone.danger}>
        <Ban data-icon="inline-start" /> Canceled
      </Badge>
    );
  }
  if (event.isStarted) {
    return (
      <Badge variant="outline" className={tone.neutral}>
        <History data-icon="inline-start" /> Ended
      </Badge>
    );
  }
  if (event.placesRemaining === 0) {
    return (
      <Badge variant="outline" className={tone.dark}>
        Full
      </Badge>
    );
  }
  if (
    event.registeredCount > 0 &&
    event.placesRemaining <= Math.max(3, Math.ceil(event.capacity * 0.1))
  ) {
    return (
      <Badge variant="outline" className={tone.warning}>
        <Flame data-icon="inline-start" /> Almost full
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className={tone.success}>
      <CheckCircle2 data-icon="inline-start" /> Open
    </Badge>
  );
}

const categoryCopy: Record<
  RegistrationCategory,
  { label: string; className: string; icon: typeof Ban }
> = {
  upcoming: { label: "Registered", className: tone.success, icon: CheckCircle2 },
  canceled: { label: "Canceled", className: tone.neutral, icon: Ban },
  event_canceled: { label: "Canceled by organizer", className: tone.danger, icon: Ban },
  past: { label: "Past event", className: tone.neutral, icon: Clock },
};

export function RegistrationBadge({ category }: { category: RegistrationCategory }) {
  const { label, className, icon: Icon } = categoryCopy[category];
  return (
    <Badge variant="outline" className={className}>
      <Icon data-icon="inline-start" /> {label}
    </Badge>
  );
}
