import { Suspense } from "react";
import type { Metadata } from "next";
import { EditEventPage } from "@/components/dashboard/event-editor";
import { PageFallback } from "@/components/page-fallback";

export const metadata: Metadata = { title: "Edit event" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <EditEventPage />
    </Suspense>
  );
}
