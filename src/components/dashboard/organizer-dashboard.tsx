"use client";

import Link from "next/link";
import {
  Ban,
  CalendarPlus,
  CalendarRange,
  Eye,
  MoreHorizontal,
  Pencil,
  Radio,
  Send,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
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
import { formatEventDateTime } from "@/lib/time";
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
        <TableSkeleton rows={4} cols={6} />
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
          <div className="overflow-hidden rounded-card border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="pl-5">Event</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Capacity</TableHead>
                  <TableHead className="text-right">Registered</TableHead>
                  <TableHead className="min-w-40">Places remaining</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((event) => (
                  <EventRow key={event.id} event={event} />
                ))}
              </TableBody>
            </Table>
          </div>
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
      <TableCell className="max-w-64 pl-5">
        <p className="truncate font-medium text-foreground">{event.title}</p>
        <p className="truncate text-xs text-muted-foreground">{event.location}</p>
      </TableCell>
      <TableCell>
        <div className="flex flex-col items-start gap-1">
          <EventStatusBadge status={event.status} />
          {event.isStarted && event.status !== "canceled" && (
            <span className="text-xs text-muted-foreground">Started</span>
          )}
        </div>
      </TableCell>
      <TableCell className="text-sm whitespace-nowrap">
        {formatEventDateTime(event.startsAt, event.timeZone)}
      </TableCell>
      <TableCell className="text-right tabular-nums">{event.capacity}</TableCell>
      <TableCell className="text-right tabular-nums">{event.activeRegistrations}</TableCell>
      <TableCell>
        <div className="flex items-center gap-3">
          <span className="w-8 text-right font-medium tabular-nums">{event.placesRemaining}</span>
          <PlacesMeter
            className="flex-1"
            capacity={event.capacity}
            registered={event.registeredCount}
            showLabel={false}
          />
        </div>
      </TableCell>
      <TableCell className="pr-5">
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

export function OrganizerDashboardPage() {
  return <RequireRole role="organizer">{(user) => <OrganizerDashboard user={user} />}</RequireRole>;
}
