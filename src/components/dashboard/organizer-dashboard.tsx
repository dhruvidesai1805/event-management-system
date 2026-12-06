"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Ban,
  CalendarPlus,
  CalendarRange,
  CalendarSearch,
  Eye,
  MoreHorizontal,
  Pencil,
  Radio,
  Send,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  EventFiltersBar,
  applyEventFilters,
  emptyFilters,
  type EventFilters,
} from "@/components/dashboard/event-filters";
import { EventSummary } from "@/components/event-summary";
import { EventStatusBadge } from "@/components/event-badges";
import { PlacesMeter } from "@/components/places-meter";
import { RequireRole } from "@/components/require-role";
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useEventAction, useOrganizerEvents } from "@/hooks/useOrganizer";
import { errorMessage } from "@/lib/api-client";
import { formatEventDateLines } from "@/lib/time";
import type { OrganizerEventDTO, UserDTO } from "@/types/api";

/** Mirrors the server rules so actions that would be refused aren't offered. */
function canEdit(e: OrganizerEventDTO) {
  return e.status === "draft" || (e.status === "published" && !e.isStarted);
}
function canCancel(e: OrganizerEventDTO) {
  return canEdit(e);
}
function canPublish(e: OrganizerEventDTO) {
  return e.status === "draft";
}

export function OrganizerDashboard({ user }: { user: UserDTO }) {
  const { data, isPending, isError, error, refetch } = useOrganizerEvents();
  const [filters, setFilters] = useState<EventFilters>(emptyFilters);
  const visible = useMemo(() => (data ? applyEventFilters(data, filters) : []), [data, filters]);

  const stats = data
    ? [
        { label: "Total events", value: data.length, icon: CalendarRange },
        {
          label: "Live now",
          value: data.filter((e) => e.status === "published" && !e.isStarted).length,
          icon: Radio,
        },
        {
          label: "Active registrations",
          value: data
            .filter((e) => e.status === "published")
            .reduce((sum, e) => sum + e.activeRegistrations, 0),
          icon: Users,
        },
        { label: "Drafts", value: data.filter((e) => e.status === "draft").length, icon: Pencil },
      ]
    : [];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Organizer dashboard"
        description={`Welcome back, ${user.name.split(" ")[0]}. Manage your events and attendees.`}
        actions={
          <Button asChild size="lg" className="shadow-md">
            <Link href="/dashboard/organizer/events/new">
              <CalendarPlus /> Create event
            </Link>
          </Button>
        }
      />

      {isPending ? (
        <TableSkeleton rows={4} cols={5} />
      ) : isError ? (
        <ErrorState
          title="Couldn't load your events"
          message={errorMessage(error)}
          onRetry={() => refetch()}
        />
      ) : data.length === 0 ? (
        <EmptyState
          icon={<CalendarPlus />}
          title="You haven't created any events yet"
          description="Create your first event as a draft, then publish it when you're ready for registrations."
          action={
            <Button asChild size="lg">
              <Link href="/dashboard/organizer/events/new">Create your first event</Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {stats.map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-card border bg-card p-5">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="text-sm font-medium">{label}</span>
                  <Icon className="size-4" />
                </div>
                <p className="font-heading mt-2 text-3xl font-medium">{value}</p>
              </div>
            ))}
          </div>
          <EventFiltersBar
            filters={filters}
            onChange={setFilters}
            shown={visible.length}
            total={data.length}
          />
          {visible.length === 0 ? (
            <EmptyState
              icon={<CalendarSearch />}
              title="No events match your filters"
              description="Try a different search term, or widen the status, timing or date range."
              action={
                <Button
                  variant="outline"
                  className="cursor-pointer"
                  onClick={() => setFilters(emptyFilters)}
                >
                  Clear search and filters
                </Button>
              }
            />
          ) : (
            <div className="overflow-hidden rounded-card border bg-card">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="h-11 w-full pl-5">Event</TableHead>
                    <TableHead className="h-11 px-4">Status</TableHead>
                    <TableHead className="h-11 px-4">Date</TableHead>
                    <TableHead className="h-11 px-4">Bookings</TableHead>
                    <TableHead className="h-11 pr-5 pl-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((event) => (
                    <EventRow key={event.id} event={event} />
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function EventRow({ event }: { event: OrganizerEventDTO }) {
  const publish = useEventAction("publish");
  const cancel = useEventAction("cancel");
  const busy = publish.isPending || cancel.isPending;

  return (
    <TableRow
      className={event.status === "canceled" || event.isStarted ? "text-muted-foreground" : ""}
    >
      <TableCell className="min-w-56 py-3.5 pl-5 whitespace-normal">
        <Link
          href={`/dashboard/organizer/events/${event.id}/registrations`}
          className="line-clamp-2 font-medium text-foreground hover:underline"
        >
          {event.title}
        </Link>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{event.location}</p>
      </TableCell>
      <TableCell className="px-4 py-3.5">
        <div className="flex flex-col items-start gap-1">
          <EventStatusBadge status={event.status} />
          {event.isStarted && event.status !== "canceled" && (
            <span className="text-xs text-muted-foreground">Started</span>
          )}
        </div>
      </TableCell>
      <TableCell className="px-4 py-3.5">
        <DateLines startsAt={event.startsAt} timeZone={event.timeZone} />
      </TableCell>
      <TableCell className="px-4 py-3.5">
        <Bookings event={event} />
      </TableCell>
      <TableCell className="py-3.5 pr-5 pl-4">
        <div className="flex items-center justify-end gap-1">
          {canPublish(event) && (
            <ConfirmDialog
              title="Publish this event?"
              description="It will appear in the public listing and attendees can start registering right away. Published events can't be moved back to draft, only canceled."
              confirmLabel="Publish event"
              cancelLabel="Not now"
              onConfirm={() =>
                publish.mutateAsync(event.id, {
                  onSuccess: () => toast.success(`"${event.title}" is now live.`),
                  onError: (err) => toast.error(errorMessage(err)),
                })
              }
              trigger={
                <Button size="sm" disabled={busy}>
                  <Send /> Publish
                </Button>
              }
            >
              <EventSummary
                event={event}
                capacityLabel={`${event.capacity} ${event.capacity === 1 ? "place" : "places"}`}
              />
            </ConfirmDialog>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button asChild size="icon-sm" variant="ghost" aria-label="View attendees">
                <Link href={`/dashboard/organizer/events/${event.id}/registrations`}>
                  <Users />
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent>View attendees</TooltipContent>
          </Tooltip>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`More actions for ${event.title}`}
                disabled={busy}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {canEdit(event) ? (
                <DropdownMenuItem asChild>
                  <Link href={`/dashboard/organizer/events/${event.id}/edit`}>
                    <Pencil /> Edit
                  </Link>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem disabled>
                  <Pencil /> Edit (read-only)
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild>
                <Link href={`/dashboard/organizer/events/${event.id}/registrations`}>
                  <Users /> View attendees
                </Link>
              </DropdownMenuItem>
              {event.status !== "draft" && (
                <DropdownMenuItem asChild>
                  <Link href={`/events/${event.id}`}>
                    <Eye /> View public page
                  </Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          {canCancel(event) && (
            <ConfirmDialog
              title="Cancel this event?"
              description="The event will be marked canceled everywhere and closed to new registrations. This can't be undone."
              confirmLabel="Cancel event"
              cancelLabel="Keep event"
              destructive
              onConfirm={() =>
                cancel.mutateAsync(event.id, {
                  onSuccess: () => toast.success(`"${event.title}" was canceled.`),
                  onError: (err) => toast.error(errorMessage(err)),
                })
              }
              trigger={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Cancel ${event.title}`}
                  disabled={busy}
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Ban />
                </Button>
              }
            >
              <EventSummary
                event={event}
                capacityLabel={`${event.activeRegistrations} of ${event.capacity} places booked`}
              />
              {event.activeRegistrations > 0 && (
                <p className="rounded-sm border border-coral/30 bg-white p-3 text-body-md text-coral">
                  {event.activeRegistrations}{" "}
                  {event.activeRegistrations === 1 ? "person is" : "people are"} registered. Their
                  registrations are kept for the record, and the event will show as canceled on
                  their dashboards.
                </p>
              )}
            </ConfirmDialog>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

function DateLines({ startsAt, timeZone }: { startsAt: string; timeZone: string }) {
  const { date, time } = formatEventDateLines(startsAt, timeZone);
  return (
    <div className="text-sm">
      <p className="text-foreground">{date}</p>
      <p className="text-xs text-muted-foreground">{time}</p>
    </div>
  );
}

/** Capacity, registrations and places left in one compact cell. */
function Bookings({ event }: { event: OrganizerEventDTO }) {
  const full = event.placesRemaining === 0;
  return (
    <div className="w-44 space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-xs tabular-nums">
        <span>
          <span className="text-sm font-medium text-foreground">{event.activeRegistrations}</span>
          <span className="text-muted-foreground"> / {event.capacity} booked</span>
        </span>
        <span className={full ? "font-medium text-coral" : "text-muted-foreground"}>
          {full ? "Full" : `${event.placesRemaining} left`}
        </span>
      </div>
      <PlacesMeter capacity={event.capacity} registered={event.registeredCount} showLabel={false} />
    </div>
  );
}

export function OrganizerDashboardPage() {
  return <RequireRole role="organizer">{(user) => <OrganizerDashboard user={user} />}</RequireRole>;
}
