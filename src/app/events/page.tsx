import { Suspense } from "react";
import type { Metadata } from "next";
import { EventsBrowser } from "@/components/events/events-browser";
import { EventGridSkeleton, PageHeader } from "@/components/states";

export const metadata: Metadata = { title: "Browse events" };

export default function EventsPage() {
  return (
    <div id="events" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-10 sm:px-6">
      <PageHeader
        title="Browse events"
        description="Published upcoming events, soonest first. Times are shown in each event's time zone."
      />
      <Suspense fallback={<EventGridSkeleton />}>
        <EventsBrowser />
      </Suspense>
    </div>
  );
}
