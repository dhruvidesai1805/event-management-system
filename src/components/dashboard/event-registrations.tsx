"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Pencil, UserRoundX } from "lucide-react";
import { EventStatusBadge } from "@/components/event-badges";
import { PlacesMeter } from "@/components/places-meter";
import { RequireRole } from "@/components/require-role";
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useEventRegistrations, useOrganizerEvent } from "@/hooks/useOrganizer";
import { ApiError, errorMessage } from "@/lib/api-client";
import { formatEventDateTime } from "@/lib/time";

function RegistrationsContent() {
  const { id } = useParams<{ id: string }>();
  const eventQuery = useOrganizerEvent(id);
  const regsQuery = useEventRegistrations(id);

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
      <Link href="/dashboard/organizer">
        <ArrowLeft /> Back to dashboard
      </Link>
    </Button>
  );

  if (eventQuery.isPending || regsQuery.isPending) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        <TableSkeleton rows={5} cols={4} />
      </div>
    );
  }
  const error = eventQuery.error ?? regsQuery.error;
  if (error || !eventQuery.data || !regsQuery.data) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <ErrorState
          title={notFound ? "Event not found" : "Couldn't load attendees"}
          message={
            notFound
              ? "This event doesn't exist or belongs to another organizer."
              : errorMessage(error)
          }
          onRetry={
            notFound
              ? undefined
              : () => {
                  eventQuery.refetch();
                  regsQuery.refetch();
                }
          }
        />
        <div className="mt-6 text-center">{back}</div>
      </div>
    );
  }

  const event = eventQuery.data;
  const registrations = regsQuery.data;
  const active = registrations.filter((r) => r.status === "active").length;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow={back}
        title="Attendees"
        description={
          <span className="flex flex-wrap items-center gap-2">
            {event.title} <EventStatusBadge status={event.status} />
          </span>
        }
        actions={
          event.status !== "canceled" && !event.isStarted ? (
            <Button asChild variant="outline" size="lg">
              <Link href={`/dashboard/organizer/events/${event.id}/edit`}>
                <Pencil /> Edit event
              </Link>
            </Button>
          ) : undefined
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Active registrations" value={String(active)} />
        <Stat label="Capacity" value={String(event.capacity)} />
        <div className="rounded-card border bg-card p-5">
          <p className="text-sm font-medium text-muted-foreground">Starts</p>
          <p className="mt-1 text-sm font-medium">
            {formatEventDateTime(event.startsAt, event.timeZone)}
          </p>
          <PlacesMeter
            className="mt-3"
            capacity={event.capacity}
            registered={event.registeredCount}
            showLabel={false}
          />
        </div>
      </div>

      {registrations.length === 0 ? (
        <EmptyState
          icon={<UserRoundX />}
          title="No registrations yet"
          description={
            event.status === "draft"
              ? "Publish this event so attendees can find it and register."
              : "Share the event page so people can sign up."
          }
          action={
            event.status === "published" ? (
              <Button asChild size="lg" variant="outline">
                <Link href={`/events/${event.id}`}>Open public page</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-hidden rounded-card border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="pl-5">Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead className="pr-5">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {registrations.map((r) => (
                <TableRow
                  key={r.id}
                  className={r.status === "canceled" ? "text-muted-foreground" : ""}
                >
                  <TableCell className="pl-5 font-medium">{r.name}</TableCell>
                  <TableCell>{r.email}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatEventDateTime(r.registeredAt, event.timeZone)}
                  </TableCell>
                  <TableCell className="pr-5">
                    {r.status === "active" ? (
                      <Badge
                        variant="outline"
                        className="border-success-border bg-white text-success"
                      >
                        Active
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-hairline bg-surface-soft text-muted-foreground"
                      >
                        Canceled
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border bg-card p-5">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="font-heading mt-1 text-3xl font-medium">{value}</p>
    </div>
  );
}

export function EventRegistrationsPage() {
  return <RequireRole role="organizer">{() => <RegistrationsContent />}</RequireRole>;
}
