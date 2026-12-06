import { Suspense } from "react";
import { EventDetail, EventDetailSkeleton } from "@/components/events/event-detail";

export default function EventDetailPage() {
  return (
    <Suspense fallback={<EventDetailSkeleton />}>
      <EventDetail />
    </Suspense>
  );
}
