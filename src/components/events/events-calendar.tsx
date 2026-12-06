"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { CalendarX2, ChevronLeft, ChevronRight, Clock, MapPin } from "lucide-react";
import { AvailabilityBadge } from "@/components/event-badges";
import { ErrorState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useEventsInRange } from "@/hooks/useEvents";
import { useIsClient } from "@/hooks/useIsClient";
import { errorMessage } from "@/lib/api-client";
import {
  WEEKDAYS,
  buildMonth,
  monthGridRange,
  parseMonthParam,
  toMonthParam,
  type CalendarDay,
} from "@/lib/calendar";
import { zoneAbbreviation } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { EventDTO } from "@/types/api";

const MAX_CHIPS = 2;

function chipTone(e: EventDTO) {
  return e.placesRemaining === 0 ? "bg-coral text-white" : "bg-mint text-ink";
}

function eventTime(e: EventDTO) {
  const d = new Date(e.startsAt);
  return `${formatInTimeZone(d, e.timeZone, "h:mm a")} ${zoneAbbreviation(d, e.timeZone)}`;
}

function DayCell({
  day,
  selected,
  onSelect,
}: {
  day: CalendarDay<EventDTO>;
  selected: boolean;
  onSelect: () => void;
}) {
  const extra = day.events.length - MAX_CHIPS;
  const label = day.date.toLocaleDateString("en", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return (
    <div
      className={cn(
        "relative flex aspect-square flex-col gap-1 border-t border-l border-hairline p-1.5 sm:aspect-auto sm:min-h-28 sm:p-2",
        day.inMonth ? "bg-white" : "bg-surface-soft",
        selected && "bg-cream",
      )}
    >
      {/* Full-cell button selects the day; event chips sit above it as real links. */}
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={`${label}: ${day.events.length} event${day.events.length === 1 ? "" : "s"}`}
        className="absolute inset-0 focus-visible:ring-3 focus-visible:ring-info-border/50 focus-visible:outline-none focus-visible:ring-inset"
      />
      <span
        className={cn(
          "pointer-events-none relative flex size-6 items-center justify-center rounded-full text-xs tabular-nums sm:text-sm",
          day.isToday
            ? "bg-ink font-medium text-white"
            : day.inMonth
              ? day.isPast
                ? "text-ink/35"
                : "text-ink"
              : "text-ink/25",
        )}
      >
        {day.label}
      </span>

      {/* Phones: dots only. */}
      {day.events.length > 0 && (
        <span className="pointer-events-none relative flex flex-wrap gap-1 sm:hidden">
          {day.events.slice(0, 3).map((e) => (
            <span
              key={e.id}
              className={cn(
                "size-1.5 rounded-full",
                e.placesRemaining === 0 ? "bg-coral" : "bg-forest",
              )}
            />
          ))}
        </span>
      )}

      {/* Larger screens: title chips that link straight to the event. */}
      <div className="relative hidden flex-col gap-1 sm:flex">
        {day.events.slice(0, MAX_CHIPS).map((e) => (
          <Link
            key={e.id}
            href={`/events/${e.id}`}
            title={`${e.title} · ${eventTime(e)}`}
            className={cn(
              "truncate rounded-[4px] px-1.5 py-0.5 text-[11px] leading-tight font-medium hover:ring-1 hover:ring-ink focus-visible:ring-2 focus-visible:ring-info-border focus-visible:outline-none",
              chipTone(e),
            )}
          >
            {e.title}
          </Link>
        ))}
        {extra > 0 && (
          <span className="pointer-events-none px-1 text-[11px] text-muted-foreground">
            +{extra} more
          </span>
        )}
      </div>
    </div>
  );
}

function DayAgenda({ day }: { day: CalendarDay<EventDTO> | null }) {
  if (!day) return null;
  const heading = day.date.toLocaleDateString("en", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return (
    <section className="mt-6" aria-live="polite">
      <h3 className="text-title-sm">{heading}</h3>
      {day.events.length === 0 ? (
        <p className="mt-2 flex items-center gap-2 text-body-md text-muted-foreground">
          <CalendarX2 className="size-4" /> No upcoming events on this day.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-hairline rounded-card border border-hairline bg-white">
          {day.events.map((e) => (
            <li key={e.id}>
              <Link
                href={`/events/${e.id}`}
                className="group flex flex-col gap-2 p-4 hover:bg-surface-soft focus-visible:bg-surface-soft focus-visible:outline-none sm:flex-row sm:items-center sm:gap-4"
              >
                <span className="flex w-36 shrink-0 items-center gap-1.5 text-caption text-ink">
                  <Clock className="size-4 text-muted-foreground" /> {eventTime(e)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-label-md text-ink group-hover:underline">
                    {e.title}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-body-md text-muted-foreground">
                    <MapPin className="size-3.5 shrink-0" />
                    <span className="truncate">{e.location}</span>
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-caption text-muted-foreground">
                    {e.placesRemaining} of {e.capacity} left
                  </span>
                  <AvailabilityBadge event={e} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function EventsCalendar() {
  const isClient = useIsClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // The month comes from the URL (?month=YYYY-MM) so it survives reloads and can
  // be shared; it defaults to the viewer's current month (computed client-side).
  const monthParam = searchParams.get("month");
  const { anchor, thisMonth } = useMemo(() => {
    if (!isClient) return { anchor: null, thisMonth: null };
    const now = new Date();
    const current = new Date(now.getFullYear(), now.getMonth(), 1);
    const requested = parseMonthParam(monthParam);
    // Only upcoming events exist, so months before the current one are never shown.
    return { anchor: requested && requested > current ? requested : current, thisMonth: current };
  }, [isClient, monthParam]);

  const range = useMemo(() => (anchor ? monthGridRange(anchor) : null), [anchor]);
  const { data, isPending, isError, error, refetch, isFetching } = useEventsInRange(range);
  const days = useMemo(
    () => (anchor ? buildMonth(anchor, data?.items ?? []) : null),
    [anchor, data],
  );

  const goToMonth = (offset: number) => {
    if (!anchor) return;
    const next = new Date(anchor.getFullYear(), anchor.getMonth() + offset, 1);
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", "calendar");
    params.set("month", toMonthParam(next));
    setSelectedKey(null);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  if (!anchor || !days) {
    return <Skeleton className="h-[34rem] w-full rounded-card" aria-label="Loading calendar" />;
  }

  const monthLabel = anchor.toLocaleDateString("en", { month: "long", year: "numeric" });
  const inMonthEvents = days.filter((d) => d.inMonth).reduce((n, d) => n + d.events.length, 0);
  // Default selection: today if it has events, otherwise the first upcoming day with events.
  const fallback =
    days.find((d) => d.inMonth && d.isToday && d.events.length > 0) ??
    days.find((d) => d.inMonth && !d.isPast && d.events.length > 0) ??
    null;
  const selected = days.find((d) => d.key === selectedKey) ?? fallback;
  const atCurrentMonth = thisMonth !== null && anchor.getTime() === thisMonth.getTime();

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-title-lg">{monthLabel}</h3>
          {isFetching && !isPending && (
            <span className="text-caption text-muted-foreground">Updating…</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="mr-2 hidden items-center gap-3 text-caption text-muted-foreground sm:flex">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[2px] bg-mint" /> Open
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[2px] bg-coral" /> Full
            </span>
          </span>
          <Button
            variant="outline"
            onClick={() => goToMonth(-1)}
            disabled={atCurrentMonth}
            aria-label="Previous month"
            size="icon"
          >
            <ChevronLeft />
          </Button>
          {!atCurrentMonth && (
            <Button
              variant="outline"
              onClick={() => {
                const params = new URLSearchParams(searchParams.toString());
                params.delete("month");
                setSelectedKey(null);
                router.replace(`${pathname}?${params.toString()}`, { scroll: false });
              }}
            >
              This month
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => goToMonth(1)}
            aria-label="Next month"
            size="icon"
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      {isError ? (
        <ErrorState
          title="Couldn't load the calendar"
          message={errorMessage(error)}
          onRetry={() => refetch()}
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-card border-r border-b border-hairline">
            <div className="grid grid-cols-7 border-t border-l border-hairline bg-surface-soft">
              {WEEKDAYS.map((d) => (
                <div key={d} className="py-2 text-center text-caption text-muted-foreground">
                  <span className="sm:hidden">{d.slice(0, 1)}</span>
                  <span className="hidden sm:inline">{d}</span>
                </div>
              ))}
            </div>
            <div
              className={cn("grid grid-cols-7 transition-opacity", isPending && "opacity-50")}
              aria-busy={isPending}
            >
              {days.map((day) => (
                <DayCell
                  key={day.key}
                  day={day}
                  selected={selected?.key === day.key}
                  onSelect={() => setSelectedKey(day.key)}
                />
              ))}
            </div>
          </div>

          {!isPending && inMonthEvents === 0 && (
            <div className="mt-6 flex flex-col items-start gap-3 rounded-card border border-dashed border-hairline bg-surface-soft p-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-body-md text-body">No upcoming events in {monthLabel}.</p>
              <Button variant="outline" onClick={() => goToMonth(1)}>
                Check next month <ChevronRight />
              </Button>
            </div>
          )}
          {data && data.total > data.items.length && (
            <p className="mt-3 text-caption text-muted-foreground">
              Showing the first {data.items.length} of {data.total} events in this period.
            </p>
          )}
          {!isPending && <DayAgenda day={selected} />}
        </>
      )}
    </div>
  );
}
