"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  CalendarHeart,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Minimize2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useEvents } from "@/hooks/useEvents";
import { useIsClient } from "@/hooks/useIsClient";
import { WEEKDAYS, buildMonth, type CalendarDay } from "@/lib/calendar";
import { formatEventDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { EventDTO } from "@/types/api";

type Day = CalendarDay<EventDTO>;

function DayTile({ day, activeId }: { day: Day; activeId: string | null }) {
  const open = day.events.some((e) => e.isOpenForRegistration);
  const full = day.events.length > 0 && !open;
  const active = activeId !== null && day.events.some((e) => e.id === activeId);
  const className = cn(
    "flex aspect-square items-center justify-center rounded-sm border text-label-md tabular-nums transition-all duration-300 lg:aspect-auto",
    open
      ? "border-mint bg-mint text-ink hover:border-ink"
      : full
        ? "border-coral bg-coral text-white hover:border-ink"
        : day.inMonth
          ? "border-hairline bg-white text-muted-foreground"
          : "border-transparent text-ink/25",
    day.isToday && !active && "border-ink text-ink",
    // The day of the event currently shown in the story card.
    active && "ring-2 ring-ink ring-offset-2 ring-offset-cream",
  );

  if (day.events.length === 0) {
    return (
      <div className={className} aria-hidden>
        {day.label}
      </div>
    );
  }
  const titles = day.events.map((e) => e.title).join(", ");
  return (
    <Link
      href={`/events/${day.events[0].id}`}
      className={className}
      title={titles}
      aria-label={`${day.label}: ${titles}${full ? " (full)" : ""}`}
    >
      {day.label}
    </Link>
  );
}

const STORY_SECONDS = 6;
const MAX_STORIES = 6;

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

const cardShell = "w-full rounded-card border border-hairline bg-white";

/**
 * Story-style spotlight: one event at a time, auto-advancing like stories.
 * Timing is driven by the active progress bar's CSS animation; when it ends we
 * advance. Pausing (hover/focus) just pauses that animation, so the bar and the
 * timer can never drift apart. Reduced-motion users get manual controls only.
 */
function StoryCard({
  events,
  index,
  onIndexChange,
}: {
  events: EventDTO[];
  index: number;
  onIndexChange: (index: number) => void;
}) {
  const [paused, setPaused] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const event = events[index];
  const count = events.length;
  const go = (next: number) => onIndexChange((next + count) % count);

  const booked =
    event.capacity > 0 ? Math.round((event.registeredCount / event.capacity) * 100) : 0;

  return (
    <div
      className={cn(cardShell, "overflow-hidden")}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      role="region"
      aria-roledescription="carousel"
      aria-label="Upcoming event highlights"
    >
      {count > 1 && (
        <div
          className="flex items-center gap-1.5 px-4 pt-3"
          role="tablist"
          aria-label="Choose event"
        >
          {events.map((e, i) => (
            <button
              key={e.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show event ${i + 1} of ${count}: ${e.title}`}
              onClick={() => go(i)}
              className="group/seg h-4 flex-1 py-1.5"
            >
              <span className="block h-1 overflow-hidden rounded-full bg-surface-strong group-hover/seg:bg-border-strong/50">
                {i < index && <span className="block h-full w-full bg-ink" />}
                {i === index && (
                  <span
                    // Re-keyed per story so the animation restarts from zero.
                    key={`${e.id}-${index}`}
                    className={cn(
                      "block h-full bg-ink",
                      reducedMotion ? "w-full" : "animate-[story-progress_linear_forwards]",
                    )}
                    style={
                      reducedMotion
                        ? undefined
                        : {
                            animationDuration: `${STORY_SECONDS}s`,
                            animationPlayState: paused ? "paused" : "running",
                          }
                    }
                    onAnimationEnd={() => go(index + 1)}
                  />
                )}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 border-b border-hairline px-3 py-3">
        {count > 1 && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Previous event"
            onClick={() => go(index - 1)}
          >
            <ChevronLeft />
          </Button>
        )}
        <div className="min-w-0 flex-1 text-center" aria-live={paused ? "polite" : "off"}>
          <p className="text-caption text-muted-foreground">
            Next up{count > 1 ? ` · ${index + 1} of ${count}` : ""}
          </p>
          <p
            key={event.id}
            className="mt-1 line-clamp-1 text-title-sm text-ink duration-300 animate-in fade-in"
          >
            {event.title}
          </p>
        </div>
        {count > 1 && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Next event"
            onClick={() => go(index + 1)}
          >
            <ChevronRight />
          </Button>
        )}
      </div>

      <Link
        key={event.id}
        href={`/events/${event.id}`}
        className="group block px-6 pt-5 pb-6 duration-300 animate-in fade-in slide-in-from-right-3 focus-visible:bg-surface-soft focus-visible:outline-none"
        aria-label={`Open ${event.title}`}
      >
        <div className="text-center">
          <p className="font-heading text-[56px] leading-none font-medium text-ink">{booked}%</p>
          <p className="mt-2 text-body-md text-muted-foreground">of places booked</p>
        </div>
        <div className="my-5 flex items-center gap-3 text-ink">
          <span className="h-px flex-1 bg-hairline" />
          <span className="flex items-center gap-1.5 text-label-md">
            <Sparkles className="size-4" /> At a glance
          </span>
          <span className="h-px flex-1 bg-hairline" />
        </div>
        <p className="text-body-md text-body">
          {formatEventDateTime(event.startsAt, event.timeZone)}
          {event.organizerName ? `, hosted by ${event.organizerName}.` : "."}
        </p>
        <ul className="mt-4 space-y-2 text-body-md text-body">
          <li className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span className="line-clamp-1">{event.location}</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1 size-2 shrink-0 rounded-[2px] bg-success-border" />
            {event.placesRemaining} of {event.capacity} places left
          </li>
        </ul>
        <p className="mt-5 flex items-center justify-center gap-1.5 text-caption text-muted-foreground">
          <span className="group-hover:underline">View event</span>
          <span aria-hidden>·</span>
          Live from
          <span className="flex items-center gap-1 text-ink">
            <CalendarHeart className="size-4" /> Gatherly
          </span>
        </p>
      </Link>
    </div>
  );
}

function SpotlightCard({
  events,
  loading,
  index,
  onIndexChange,
}: {
  events: EventDTO[];
  loading: boolean;
  index: number;
  onIndexChange: (index: number) => void;
}) {
  if (loading) {
    return (
      <div className={cn(cardShell, "p-6")}>
        <Skeleton className="mx-auto h-5 w-2/3" />
        <Skeleton className="mx-auto mt-6 h-14 w-32" />
        <Skeleton className="mt-6 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-5/6" />
      </div>
    );
  }
  if (events.length === 0) {
    return (
      <div className={cn(cardShell, "p-6 text-center")}>
        <p className="text-title-sm">No upcoming events yet</p>
        <p className="mt-2 text-body-md text-muted-foreground">
          Be the first to put something on the calendar.
        </p>
        <Button asChild size="lg" className="mt-5">
          <Link href="/signup">Host an event</Link>
        </Button>
      </div>
    );
  }
  return <StoryCard events={events} index={index} onIndexChange={onIndexChange} />;
}

export function CalendarHero() {
  const isClient = useIsClient();
  const { data, isPending } = useEvents(1);
  const events = useMemo(() => data?.items ?? [], [data]);
  const [storyIndex, setStoryIndex] = useState(0);
  // The card overlaps part of the calendar; visitors can tuck it away to see every date.
  const [cardHidden, setCardHidden] = useState(false);

  // Dates depend on the viewer's clock, so they are only computed in the browser
  // (Cache Components forbids `new Date()` while prerendering).
  // Show the current month, or the month of the next event if this one is empty.
  const anchor = useMemo(() => {
    if (!isClient) return null;
    const now = new Date();
    const hasThisMonth = events.some((e) => {
      const d = new Date(e.startsAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    return !hasThisMonth && events[0] ? new Date(events[0].startsAt) : now;
  }, [events, isClient]);
  const days = useMemo(() => (anchor ? buildMonth(anchor, events) : null), [anchor, events]);
  const monthLabel = anchor
    ? anchor.toLocaleString("en", { month: "long", year: "numeric" })
    : "\u00a0";

  // Stories: events that still have places, most in-demand first, then the soonest.
  const stories = useMemo(() => {
    const ratio = (e: EventDTO) => e.registeredCount / e.capacity;
    const open = events
      .filter((e) => e.isOpenForRegistration)
      .sort((a, b) => ratio(b) - ratio(a) || a.startsAt.localeCompare(b.startsAt));
    return (open.length ? open : events).slice(0, MAX_STORIES);
  }, [events]);
  // Clamp in case the list shrinks after a refetch.
  const activeIndex = stories.length ? storyIndex % stories.length : 0;
  // Outline the spotlighted day only while the card is visible.
  const activeId = cardHidden ? null : (stories[activeIndex]?.id ?? null);

  return (
    <section className="section-y flex overflow-hidden border-b border-hairline bg-surface-warm lg:min-h-[calc(100svh-4rem)] lg:items-center lg:py-10">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div>
          <span className="inline-flex items-center gap-2.5 rounded-sm border border-hairline px-3 py-1.5 text-caption text-ink">
            <span className="size-2 rounded-[2px] bg-ink" />
            Event management
          </span>
          <h1 className="mt-6 text-display-lg sm:text-display-xl">
            Fill every seat. Never overbook one.
          </h1>
          <p className="mt-5 max-w-lg text-title-md text-body">
            Discover what&apos;s on, save your spot in a click, or host your own events and watch
            registrations arrive live.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <a href="#events">
                Explore events <ArrowRight />
              </a>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/signup">Host an event</Link>
            </Button>
          </div>
        </div>

        <div className="relative">
          {/* Calendar wall on a flat cream block; it bleeds past the right edge on large screens. */}
          <div
            className="hidden rounded-lg bg-cream p-6 sm:block lg:w-[115%]"
            aria-label={`Calendar for ${monthLabel}`}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="text-label-md text-ink">{monthLabel}</span>
              <span className="flex items-center gap-4 text-caption text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[2px] bg-mint" /> Open
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[2px] bg-coral" /> Full
                </span>
              </span>
            </div>
            <div className="mb-2 grid grid-cols-7 gap-2">
              {WEEKDAYS.map((d) => (
                <div key={d} className="text-center text-caption text-muted-foreground">
                  {d}
                </div>
              ))}
            </div>
            {/*
              On laptops the six week rows share the viewport height left after the
              header, paddings and card overhang (~19rem), so the hero fits in one screen.
            */}
            <div className="grid grid-cols-7 gap-2 lg:auto-rows-[clamp(2.5rem,calc((100svh-19rem)/6),4.5rem)]">
              {days
                ? days.map((day) => <DayTile key={day.key} day={day} activeId={activeId} />)
                : Array.from({ length: 42 }, (_, i) => (
                    <div
                      key={i}
                      className="aspect-square rounded-sm border border-hairline bg-white lg:aspect-auto"
                    />
                  ))}
            </div>
          </div>

          <div className="relative mx-auto max-w-sm sm:absolute sm:right-4 sm:-bottom-12 sm:w-[21rem] lg:-right-[12%] lg:-bottom-6">
            {cardHidden ? (
              <div className="hidden justify-end sm:flex">
                <Button
                  variant="outline"
                  size="lg"
                  className="shadow-3d duration-200 animate-in fade-in zoom-in-95"
                  onClick={() => setCardHidden(false)}
                  aria-expanded={false}
                  aria-controls="hero-spotlight"
                >
                  <Sparkles /> Show next up
                </Button>
              </div>
            ) : (
              <div
                id="hero-spotlight"
                className="relative duration-200 animate-in fade-in zoom-in-95"
              >
                <div className="shadow-3d-lg rounded-card">
                  <SpotlightCard
                    events={stories}
                    loading={isPending}
                    index={activeIndex}
                    onIndexChange={setStoryIndex}
                  />
                </div>
                {/* The calendar only shows from sm up, so hiding is only offered there. */}
                <button
                  type="button"
                  onClick={() => setCardHidden(true)}
                  aria-expanded
                  aria-controls="hero-spotlight"
                  aria-label="Hide the next up card to see the full calendar"
                  title="Hide card"
                  className="absolute -top-3 -right-3 hidden size-8 items-center justify-center rounded-full border border-hairline bg-white text-ink shadow-3d transition-colors hover:border-border-strong focus-visible:ring-3 focus-visible:ring-info-border/50 focus-visible:outline-none sm:flex"
                >
                  <Minimize2 className="size-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
