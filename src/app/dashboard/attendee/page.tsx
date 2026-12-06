import { Suspense } from "react";
import type { Metadata } from "next";
import { AttendeeDashboardPage } from "@/components/dashboard/attendee-dashboard";
import { PageFallback } from "@/components/page-fallback";

export const metadata: Metadata = { title: "My registrations" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <AttendeeDashboardPage />
    </Suspense>
  );
}
