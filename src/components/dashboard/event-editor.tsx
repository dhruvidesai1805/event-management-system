"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { toast } from "sonner";
import { EventForm } from "@/components/dashboard/event-form";
import { EventStatusBadge } from "@/components/event-badges";
import { RequireRole } from "@/components/require-role";
import { ErrorState, PageHeader, TableSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { useCreateEvent, useOrganizerEvent, useUpdateEvent } from "@/hooks/useOrganizer";
import { ApiError, errorMessage } from "@/lib/api-client";
import { utcToZonedWallTime } from "@/lib/time";

function BackLink() {
  return (
    <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
      <Link href="/dashboard/organizer">
        <ArrowLeft /> Back to dashboard
      </Link>
    </Button>
  );
}

function NewEventContent() {
  const router = useRouter();
  const create = useCreateEvent();
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow={<BackLink />}
        title="Create an event"
        description="New events start as drafts. Publish when you're ready to take registrations."
      />
      <EventForm
        mode="create"
        submitLabel="Create draft"
        cancelHref="/dashboard/organizer"
        onSubmit={async (payload) => {
          await create.mutateAsync(payload as Required<typeof payload>);
          toast.success("Draft created. Publish it from your dashboard when ready.");
          router.push("/dashboard/organizer");
        }}
      />
    </div>
  );
}

function EditEventContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: event, isPending, isError, error, refetch } = useOrganizerEvent(id);
  const update = useUpdateEvent(id);

  if (isPending) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <TableSkeleton rows={6} cols={1} />
      </div>
    );
  }
  if (isError) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <ErrorState
          title={notFound ? "Event not found" : "Couldn't load the event"}
          message={
            notFound
              ? "This event doesn't exist or belongs to another organizer."
              : errorMessage(error)
          }
          onRetry={notFound ? undefined : () => refetch()}
        />
        <div className="mt-6 text-center">
          <BackLink />
        </div>
      </div>
    );
  }

  const readOnly = event.status === "canceled" || (event.status === "published" && event.isStarted);
  const wall = utcToZonedWallTime(event.startsAt, event.timeZone);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow={<BackLink />}
        title="Edit event"
        description={
          <span className="flex flex-wrap items-center gap-2">
            {event.title} <EventStatusBadge status={event.status} />
          </span>
        }
      />
      {readOnly ? (
        <div className="flex flex-col items-center rounded-card border bg-card px-6 py-14 text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-muted">
            <Lock className="size-6 text-muted-foreground" />
          </div>
          <h2 className="font-heading text-xl font-medium">This event is read-only</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {event.status === "canceled"
              ? "Canceled events can't be edited."
              : "This event has started, so it can no longer be changed."}
          </p>
          <Button asChild size="lg" className="mt-6">
            <Link href={`/dashboard/organizer/events/${event.id}/registrations`}>
              View attendees
            </Link>
          </Button>
        </div>
      ) : (
        <EventForm
          mode="edit"
          submitLabel="Save changes"
          cancelHref="/dashboard/organizer"
          initial={{
            title: event.title,
            description: event.description,
            date: wall.date,
            time: wall.time,
            timeZone: event.timeZone,
            location: event.location,
            capacity: String(event.capacity),
          }}
          onSubmit={async (payload) => {
            await update.mutateAsync(payload);
            toast.success("Changes saved.");
            router.push("/dashboard/organizer");
          }}
        />
      )}
    </div>
  );
}

export function NewEventPage() {
  return <RequireRole role="organizer">{() => <NewEventContent />}</RequireRole>;
}

export function EditEventPage() {
  return <RequireRole role="organizer">{() => <EditEventContent />}</RequireRole>;
}
