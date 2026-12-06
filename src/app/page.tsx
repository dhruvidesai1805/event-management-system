import { Suspense } from "react";
import Link from "next/link";
import { CalendarCheck2, Globe2, ShieldCheck } from "lucide-react";
import { EventsBrowser } from "@/components/events/events-browser";
import { CalendarHero } from "@/components/home/calendar-hero";
import { EventGridSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";

// Colour-blocked signature cards break up the page instead of gradients or imagery.
const highlights = [
  {
    icon: CalendarCheck2,
    title: "Real-time availability",
    text: "Places update the moment someone registers, so what you see is what's left.",
    className: "bg-coral text-white",
  },
  {
    icon: Globe2,
    title: "Every time zone",
    text: "Times are shown in the venue's own zone, with your local time alongside.",
    className: "bg-forest text-white",
  },
  {
    icon: ShieldCheck,
    title: "Never overbooked",
    text: "Capacity is guaranteed, even when everyone rushes for the last seat.",
    className: "bg-surface-dark text-white",
  },
];

export default function HomePage() {
  return (
    <>
      <CalendarHero />

      <section className="mx-auto w-full max-w-6xl px-4 pt-24 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          {highlights.map(({ icon: Icon, title, text, className }) => (
            <div key={title} className={`shadow-3d-slab rounded-lg p-8 lg:p-12 ${className}`}>
              <Icon className="size-6 opacity-90" />
              <h2 className="text-title-lg mt-6 text-white">{title}</h2>
              <p className="text-body-md mt-2 text-white/80">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="events" className="section-y mx-auto w-full max-w-6xl scroll-mt-16 px-4 sm:px-6">
        <div className="mb-8">
          <h2 className="text-display-md">Upcoming events</h2>
          <p className="text-body-md mt-2 text-muted-foreground">
            Soonest first. Pick one and save your spot.
          </p>
        </div>
        <Suspense fallback={<EventGridSkeleton />}>
          <EventsBrowser elevatedCards />
        </Suspense>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-card bg-cream p-8 shadow-3d sm:flex-row sm:items-center lg:p-12">
          <div>
            <h2 className="text-display-md">Have something to share?</h2>
            <p className="text-body-md mt-2 max-w-xl text-body">
              Create an organizer account, draft your event and publish it when you&apos;re ready.
            </p>
          </div>
          <Button asChild size="lg">
            <Link href="/signup">Start hosting</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
