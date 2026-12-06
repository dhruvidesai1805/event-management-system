"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, CalendarSearch, LayoutGrid } from "lucide-react";
import { EventCard } from "@/components/event-card";
import { EventsCalendar } from "@/components/events/events-calendar";
import { Pagination } from "@/components/pagination";
import { EmptyState, ErrorState, EventGridSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { useEvents } from "@/hooks/useEvents";
import { errorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type View = "list" | "calendar";

function ViewToggle({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  const options: { value: View; label: string; icon: typeof LayoutGrid }[] = [
    { value: "list", label: "List", icon: LayoutGrid },
    { value: "calendar", label: "Calendar", icon: CalendarDays },
  ];
  return (
    <div
      className="inline-flex rounded-sm border border-hairline bg-white p-0.5"
      role="group"
      aria-label="Choose how to view events"
    >
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={view === value}
          onClick={() => onChange(value)}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-[4px] px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-info-border/40 focus-visible:outline-none",
            view === value ? "bg-ink text-white" : "text-muted-foreground hover:text-ink",
          )}
        >
          <Icon className="size-4" /> {label}
        </button>
      ))}
    </div>
  );
}

function EventsList({ elevatedCards }: { elevatedCards: boolean }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const { data, isPending, isError, error, refetch, isFetching } = useEvents(page);

  const goTo = (next: number) => {
    router.push(next === 1 ? pathname : `${pathname}?page=${next}`, { scroll: false });
    document.getElementById("events")?.scrollIntoView({ behavior: "smooth" });
  };

  if (isPending) return <EventGridSkeleton />;
  if (isError) {
    return (
      <ErrorState
        title="Couldn't load events"
        message={errorMessage(error)}
        onRetry={() => refetch()}
      />
    );
  }
  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={<CalendarSearch />}
        title={page > 1 ? "No more events on this page" : "No upcoming events yet"}
        description={
          page > 1
            ? "You've reached the end of the list."
            : "Nothing is scheduled right now. Check back soon, or host the first event yourself."
        }
        action={
          page > 1 ? (
            <Button size="lg" variant="outline" onClick={() => goTo(1)}>
              Back to first page
            </Button>
          ) : (
            <Button asChild size="lg">
              <Link href="/signup">Become an organizer</Link>
            </Button>
          )
        }
      />
    );
  }

  return (
    <div className={isFetching ? "opacity-70 transition-opacity" : "transition-opacity"}>
      <p className="mb-4 text-sm text-muted-foreground">
        {data.total} upcoming event{data.total === 1 ? "" : "s"}
      </p>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {data.items.map((event) => (
          <EventCard key={event.id} event={event} elevated={elevatedCards} />
        ))}
      </div>
      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        onPageChange={goTo}
        disabled={isFetching}
      />
    </div>
  );
}

export function EventsBrowser({ elevatedCards = false }: { elevatedCards?: boolean }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  // The view lives in the URL (?view=calendar) so it survives reloads and links.
  const view: View = searchParams.get("view") === "calendar" ? "calendar" : "list";

  const setView = (next: View) => {
    if (next === view) return;
    const params = new URLSearchParams();
    if (next === "calendar") params.set("view", "calendar");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <div>
      <div className="mb-6 flex justify-end">
        <ViewToggle view={view} onChange={setView} />
      </div>
      {view === "calendar" ? <EventsCalendar /> : <EventsList elevatedCards={elevatedCards} />}
    </div>
  );
}
