"use client";

import Link from "next/link";
import { CalendarDays, CalendarX2, History, MapPin, Ticket } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { RequireRole } from "@/components/require-role";
import { RegistrationBadge } from "@/components/event-badges";
import { eventSurface } from "@/components/event-art";
import { EmptyState, ErrorState, PageHeader, TableSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCancelRegistration, useMyRegistrations } from "@/hooks/useEvents";
import { errorMessage } from "@/lib/api-client";
import { formatEventDateTime, formatEventParts } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { MyRegistrationDTO, UserDTO } from "@/types/api";

export function AttendeeDashboard({ user }: { user: UserDTO }) {
  const { data, isPending, isError, error, refetch } = useMyRegistrations();

  const upcoming = data?.filter((r) => r.category === "upcoming") ?? [];
  const history = data?.filter((r) => r.category !== "upcoming") ?? [];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <PageHeader
        title={`Hi, ${user.name.split(" ")[0]}`}
        description="Your registrations, all in one place."
        actions={
          <Button asChild size="lg">
            <Link href="/events">
              <Ticket /> Find events
            </Link>
          </Button>
        }
      />

      {isPending ? (
        <TableSkeleton rows={3} cols={3} />
      ) : isError ? (
        <ErrorState
          title="Couldn't load your registrations"
          message={errorMessage(error)}
          onRetry={() => refetch()}
        />
      ) : (
        <Tabs defaultValue="upcoming">
          <TabsList className="mb-4">
            <TabsTrigger value="upcoming" className="px-4">
              Upcoming <CountPill n={upcoming.length} />
            </TabsTrigger>
            <TabsTrigger value="history" className="px-4">
              Canceled / past <CountPill n={history.length} />
            </TabsTrigger>
          </TabsList>
          <TabsContent value="upcoming" className="space-y-3">
            {upcoming.length === 0 ? (
              <EmptyState
                icon={<CalendarDays />}
                title="No upcoming registrations"
                description="When you register for an event, it will show up here."
                action={
                  <Button asChild size="lg">
                    <Link href="/events">Browse events</Link>
                  </Button>
                }
              />
            ) : (
              upcoming.map((r) => <RegistrationRow key={r.id} registration={r} />)
            )}
          </TabsContent>
          <TabsContent value="history" className="space-y-3">
            {history.length === 0 ? (
              <EmptyState
                icon={<History />}
                title="Nothing here yet"
                description="Canceled registrations, events canceled by organizers and past events appear here."
              />
            ) : (
              history.map((r) => <RegistrationRow key={r.id} registration={r} muted />)
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function CountPill({ n }: { n: number }) {
  return (
    <span className="ml-1.5 rounded-full bg-background/80 px-1.5 text-xs font-medium text-foreground">
      {n}
    </span>
  );
}

function RegistrationRow({
  registration,
  muted,
}: {
  registration: MyRegistrationDTO;
  muted?: boolean;
}) {
  const cancel = useCancelRegistration();
  const { event } = registration;
  const parts = formatEventParts(event.startsAt, event.timeZone);

  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-card border bg-card p-4 transition-shadow sm:flex-row sm:items-center",
        muted ? "bg-muted/40" : "hover:shadow-md",
      )}
    >
      <div
        className={cn(
          "flex size-16 shrink-0 flex-col items-center justify-center rounded-card text-ink",
          muted && "opacity-50 grayscale",
        )}
        style={{ background: eventSurface(event.id) }}
        aria-hidden
      >
        <span className="text-[0.65rem] font-medium tracking-wider uppercase">{parts.month}</span>
        <span className="font-heading text-2xl leading-none font-medium">{parts.day}</span>
      </div>
      <div className={cn("min-w-0 flex-1", muted && "text-muted-foreground")}>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/events/${event.id}`}
            className={cn(
              "font-heading font-medium hover:text-primary hover:underline",
              muted ? "text-muted-foreground" : "text-foreground",
            )}
          >
            {event.title}
          </Link>
          <RegistrationBadge category={registration.category} />
        </div>
        <div className="mt-1.5 flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:gap-4">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-4" />{" "}
            {formatEventDateTime(event.startsAt, event.timeZone)}
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin className="size-4" /> <span className="line-clamp-1">{event.location}</span>
          </span>
        </div>
        {registration.category === "event_canceled" && (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-coral">
            <CalendarX2 className="size-4" /> The organizer canceled this event.
          </p>
        )}
      </div>
      {registration.category === "upcoming" && (
        <ConfirmDialog
          title="Cancel your registration?"
          description={
            <>
              You&apos;ll give up your place at <strong>{event.title}</strong>. You can register
              again later if places remain.
            </>
          }
          confirmLabel="Cancel registration"
          destructive
          onConfirm={() =>
            cancel.mutateAsync(registration.id, {
              onSuccess: () => toast.success("Registration canceled."),
              onError: (err) => toast.error(errorMessage(err)),
            })
          }
          trigger={
            <Button variant="outline" size="lg" disabled={cancel.isPending} className="shrink-0">
              Cancel
            </Button>
          }
        />
      )}
    </div>
  );
}

export function AttendeeDashboardPage() {
  return <RequireRole role="attendee">{(user) => <AttendeeDashboard user={user} />}</RequireRole>;
}
