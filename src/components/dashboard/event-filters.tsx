"use client";

import { useLayoutEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { Check, ListFilter, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { utcToZonedWallTime } from "@/lib/time";
import type { EventStatus, OrganizerEventDTO } from "@/types/api";

export type Timing = "all" | "upcoming" | "started";

export type EventFilters = {
  q: string;
  statuses: EventStatus[];
  timing: Timing;
  /** yyyy-MM-dd, compared with the event's local date at the venue. */
  from: string;
  to: string;
};

export const emptyFilters: EventFilters = {
  q: "",
  statuses: [],
  timing: "all",
  from: "",
  to: "",
};

const STATUSES: { value: EventStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "canceled", label: "Canceled" },
];

const TIMINGS: { value: Timing; label: string }[] = [
  { value: "all", label: "All" },
  { value: "upcoming", label: "Upcoming" },
  { value: "started", label: "Started" },
];

/** Number of filters set in the popover (search is counted separately). */
export function countPanelFilters(f: EventFilters) {
  return f.statuses.length + (f.timing !== "all" ? 1 : 0) + (f.from ? 1 : 0) + (f.to ? 1 : 0);
}

export function hasAnyFilter(f: EventFilters) {
  return f.q.trim() !== "" || countPanelFilters(f) > 0;
}

export function applyEventFilters(events: OrganizerEventDTO[], f: EventFilters) {
  const q = f.q.trim().toLowerCase();
  return events.filter((e) => {
    if (q && !`${e.title} ${e.location}`.toLowerCase().includes(q)) return false;
    if (f.statuses.length > 0 && !f.statuses.includes(e.status)) return false;
    if (f.timing === "upcoming" && e.isStarted) return false;
    if (f.timing === "started" && !e.isStarted) return false;
    if (f.from || f.to) {
      // Same calendar day the table shows: the date at the venue.
      const day = utcToZonedWallTime(e.startsAt, e.timeZone).date;
      if (f.from && day < f.from) return false;
      if (f.to && day > f.to) return false;
    }
    return true;
  });
}

const prettyDate = (d: string) => format(parseISO(d), "d MMM yyyy");

export function EventFiltersBar({
  filters,
  onChange,
  shown,
  total,
}: {
  filters: EventFilters;
  onChange: (next: EventFilters) => void;
  shown: number;
  total: number;
}) {
  const [open, setOpen] = useState(false);
  // Keep the chosen filters when you leave and return, but never come back to
  // an open popover (the page stays alive in a hidden <Activity>).
  useLayoutEffect(() => () => setOpen(false), []);
  const panelCount = countPanelFilters(filters);
  const set = <K extends keyof EventFilters>(key: K, value: EventFilters[K]) =>
    onChange({ ...filters, [key]: value });

  const toggleStatus = (s: EventStatus) =>
    set(
      "statuses",
      filters.statuses.includes(s)
        ? filters.statuses.filter((x) => x !== s)
        : [...filters.statuses, s],
    );

  const chips: { key: string; label: string; clear: () => void }[] = [
    ...filters.statuses.map((s) => ({
      key: `status-${s}`,
      label: `Status: ${STATUSES.find((x) => x.value === s)!.label}`,
      clear: () => toggleStatus(s),
    })),
    ...(filters.timing !== "all"
      ? [
          {
            key: "timing",
            label: filters.timing === "upcoming" ? "Upcoming" : "Started",
            clear: () => set("timing", "all"),
          },
        ]
      : []),
    ...(filters.from
      ? [{ key: "from", label: `From ${prettyDate(filters.from)}`, clear: () => set("from", "") }]
      : []),
    ...(filters.to
      ? [{ key: "to", label: `To ${prettyDate(filters.to)}`, clear: () => set("to", "") }]
      : []),
  ];

  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search events"
            placeholder="Search by title or location"
            className="h-10 pr-9 pl-9 [&::-webkit-search-cancel-button]:appearance-none"
            value={filters.q}
            onChange={(e) => set("q", e.target.value)}
          />
          {filters.q && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => set("q", "")}
              className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="h-10 cursor-pointer gap-2 px-3.5">
              <ListFilter />
              Filters
              {panelCount > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-medium text-primary-foreground tabular-nums">
                  {panelCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 p-0">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <p className="text-sm font-medium">Filter events</p>
              {panelCount > 0 && (
                <button
                  type="button"
                  onClick={() => onChange({ ...emptyFilters, q: filters.q })}
                  className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="space-y-5 px-4 py-4">
              <fieldset className="space-y-2">
                <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Status
                </legend>
                <div className="flex flex-wrap gap-2">
                  {STATUSES.map(({ value, label }) => {
                    const on = filters.statuses.includes(value);
                    return (
                      <button
                        key={value}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() => toggleStatus(value)}
                        className={cn(
                          "flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
                          on
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-hairline bg-white text-foreground hover:border-border-strong",
                        )}
                      >
                        {on && <Check className="size-3.5" />}
                        {label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="space-y-2">
                <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Timing
                </legend>
                <div className="grid grid-cols-3 rounded-lg bg-muted p-1" role="radiogroup">
                  {TIMINGS.map(({ value, label }) => {
                    const on = filters.timing === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => set("timing", value)}
                        className={cn(
                          "h-7 cursor-pointer rounded-md text-sm transition-colors",
                          on
                            ? "bg-white font-medium text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Event date
                </legend>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="filter-from" className="text-xs text-muted-foreground">
                      From
                    </Label>
                    <Input
                      id="filter-from"
                      type="date"
                      className="h-9 px-2.5"
                      max={filters.to || undefined}
                      value={filters.from}
                      onChange={(e) => set("from", e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="filter-to" className="text-xs text-muted-foreground">
                      To
                    </Label>
                    <Input
                      id="filter-to"
                      type="date"
                      className="h-9 px-2.5"
                      min={filters.from || undefined}
                      value={filters.to}
                      onChange={(e) => set("to", e.target.value)}
                    />
                  </div>
                </div>
              </fieldset>
            </div>

            <div className="flex justify-end border-t px-4 py-3">
              <Button size="sm" className="cursor-pointer px-4" onClick={() => setOpen(false)}>
                Done
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        <p className="ml-auto text-sm text-muted-foreground" aria-live="polite">
          {shown === total
            ? `${total} ${total === 1 ? "event" : "events"}`
            : `${shown} of ${total} events`}
        </p>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <span
              key={c.key}
              className="flex h-7 items-center gap-1 rounded-full border border-hairline bg-white pr-1 pl-3 text-xs font-medium"
            >
              {c.label}
              <button
                type="button"
                aria-label={`Remove filter ${c.label}`}
                onClick={c.clear}
                className="flex size-5 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => onChange({ ...emptyFilters, q: filters.q })}
            className="cursor-pointer text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
