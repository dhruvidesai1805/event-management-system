import { Suspense } from "react";
import type { Metadata } from "next";
import { NewEventPage } from "@/components/dashboard/event-editor";
import { PageFallback } from "@/components/page-fallback";

export const metadata: Metadata = { title: "Create event" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <NewEventPage />
    </Suspense>
  );
}
