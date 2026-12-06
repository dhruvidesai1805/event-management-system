import { Suspense } from "react";
import type { Metadata } from "next";
import { OrganizerDashboardPage } from "@/components/dashboard/organizer-dashboard";
import { PageFallback } from "@/components/page-fallback";

export const metadata: Metadata = { title: "Organizer dashboard" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <OrganizerDashboardPage />
    </Suspense>
  );
}
