import { Suspense } from "react";
import type { Metadata } from "next";
import { EventRegistrationsPage } from "@/components/dashboard/event-registrations";
import { PageFallback } from "@/components/page-fallback";

export const metadata: Metadata = { title: "Attendees" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <EventRegistrationsPage />
    </Suspense>
  );
}
