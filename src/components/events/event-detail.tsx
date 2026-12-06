"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Ban,
  CalendarDays,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  MapPin,
  Ticket,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EventSummary } from "@/components/event-summary";
import { eventSurface } from "@/components/event-art";
import { AvailabilityBadge } from "@/components/event-badges";
import { PlacesMeter } from "@/components/places-meter";
import { ErrorState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/hooks/useAuth";
import { useCancelRegistration, useEvent, useRegister } from "@/hooks/useEvents";
import { ApiError, errorMessage } from "@/lib/api-client";
import { formatEventDateTime, getBrowserTimeZone, zonesDiffer } from "@/lib/time";
import type { PublicEventDetailDTO, UserDTO } from "@/types/api";

export function EventDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading event">
      <Skeleton className="h-56 rounded-none" />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <Skeleton className="h-80 rounded-card" />
      </div>
    </div>
  );
}

export function EventDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: event, isPending, isError, error, refetch } = useEvent(id);
  const { data: user } = useMe();

  if (isPending) return <EventDetailSkeleton />;
  if (isError) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <ErrorState
          title={notFound ? "Event not found" : "Couldn't load this event"}
          message={notFound ? "This event doesn't exist or isn't public." : errorMessage(error)}
          onRetry={notFound ? undefined : () => refetch()}
        />
        <div className="mt-6 text-center">
          <Button asChild variant="ghost">
            <Link href="/events">
              <ArrowLeft /> Back to events
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const viewerZone = getBrowserTimeZone();
  const showLocal = zonesDiffer(event.startsAt, event.timeZone, viewerZone);

  return (
    <article>
      <div className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
        <div className="rounded-lg p-8 lg:p-12" style={{ background: eventSurface(event.id) }}>
          <Link
            href="/events"
            className="text-body-md inline-flex items-center gap-1.5 text-ink hover:underline"
          >
            <ArrowLeft className="size-4" /> All events
          </Link>
          <div className="mt-8 flex flex-wrap items-center gap-2">
            <AvailabilityBadge event={event} />
          </div>
          <h1 className="text-display-md sm:text-display-xl mt-3 max-w-3xl">{event.title}</h1>
          {event.organizerName && (
            <p className="text-body-md mt-3 flex items-center gap-2 text-ink/80">
              <UserRound className="size-4" /> Hosted by {event.organizerName}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_380px]">
        <div className="order-2 lg:order-1">
          {event.status === "canceled" && (
            <Notice tone="danger" icon={<Ban />} title="This event has been canceled">
              The organizer canceled this event. Registration is closed.
            </Notice>
          )}
          {event.status !== "canceled" && event.isStarted && (
            <Notice tone="muted" icon={<Clock />} title="This event has started or ended">
              Registration is closed for this event.
            </Notice>
          )}
          <h2 className="font-heading text-xl font-medium">About this event</h2>
          <p className="mt-3 leading-relaxed whitespace-pre-line text-foreground/85">
            {event.description}
          </p>
        </div>

        <aside className="order-1 lg:order-2">
          <div className="rounded-card border bg-card p-6 lg:sticky lg:top-24">
            <dl className="space-y-4">
              <InfoRow icon={<CalendarDays />} label="Date and time">
                <dd className="font-medium">
                  {formatEventDateTime(event.startsAt, event.timeZone)}
                </dd>
                <dd className="text-xs text-muted-foreground">
                  {event.timeZone.replace(/_/g, " ")}
                </dd>
                {showLocal && (
                  <dd className="mt-1 text-sm text-muted-foreground">
                    Your time: {formatEventDateTime(event.startsAt, viewerZone)}
                  </dd>
                )}
              </InfoRow>
              <InfoRow icon={<MapPin />} label="Location">
                <dd className="font-medium">{event.location}</dd>
              </InfoRow>
              <InfoRow icon={<Users />} label="Capacity">
                <dd className="font-medium">
                  {event.capacity} {event.capacity === 1 ? "place" : "places"} ·{" "}
                  {event.placesRemaining} remaining
                </dd>
              </InfoRow>
            </dl>
            <PlacesMeter
              className="mt-5"
              capacity={event.capacity}
              registered={event.registeredCount}
            />
            <div className="mt-6 border-t pt-6">
              <RegistrationPanel event={event} user={user ?? null} />
            </div>
          </div>
        </aside>
      </div>
    </article>
  );
}

function RegistrationPanel({ event, user }: { event: PublicEventDetailDTO; user: UserDTO | null }) {
  const register = useRegister();
  const cancel = useCancelRegistration();
  const registration = event.myRegistration;

  if (event.status === "canceled") {
    return (
      <PanelMessage icon={<Ban />} title="Registration closed">
        {registration
          ? "Your registration is kept for the record, but this event will not take place."
          : "This event was canceled by the organizer."}
      </PanelMessage>
    );
  }
  if (event.isStarted) {
    return (
      <PanelMessage icon={<Clock />} title="This event has started or ended">
        {registration
          ? "You were registered for this event."
          : "Registration is no longer available."}
      </PanelMessage>
    );
  }
  if (!user) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Log in with an attendee account to save your spot.
        </p>
        <Button asChild size="lg" className="h-11 w-full">
          <Link href={`/login?next=/events/${event.id}`}>
            <Ticket /> Log in to register
          </Link>
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          New here?{" "}
          <Link
            href={`/signup?next=/events/${event.id}`}
            className="font-medium text-primary hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    );
  }
  if (user.role === "organizer") {
    return (
      <PanelMessage icon={<Info />} title="Organizers can't register">
        You&apos;re signed in as an organizer. Use an attendee account to register for events.
      </PanelMessage>
    );
  }
  if (registration) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-success-border bg-white p-4 text-success">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
          <div>
            <p className="font-medium">You&apos;re registered</p>
            <p className="text-sm text-success/80">
              Since {formatEventDateTime(registration.createdAt, event.timeZone)}
            </p>
          </div>
        </div>
        <ConfirmDialog
          title="Cancel your registration?"
          description="Your place will be released so someone else can take it. You can register again later if places are still available."
          confirmLabel="Cancel registration"
          destructive
          onConfirm={() =>
            cancel.mutateAsync(registration.id, {
              onSuccess: () => toast.success("Your registration was canceled."),
              onError: (err) => toast.error(errorMessage(err)),
            })
          }
          trigger={
            <Button variant="outline" size="lg" className="h-10 w-full" disabled={cancel.isPending}>
              Cancel registration
            </Button>
          }
        />
      </div>
    );
  }
  if (event.placesRemaining === 0) {
    return (
      <PanelMessage icon={<Users />} title="This event is full">
        All places have been taken. Check back later in case someone cancels.
      </PanelMessage>
    );
  }
  return (
    <ConfirmDialog
      title="Confirm your registration"
      description="You're about to save a place at this event. You can cancel any time before it starts."
      confirmLabel="Confirm registration"
      cancelLabel="Not now"
      onConfirm={() =>
        register.mutateAsync(event.id, {
          onSuccess: () => toast.success("You're registered! See you there."),
          onError: (err) => toast.error(errorMessage(err)),
        })
      }
      trigger={
        <Button size="lg" className="h-11 w-full text-base" disabled={register.isPending}>
          {register.isPending ? <Loader2 className="animate-spin" /> : <Ticket />}
          {register.isPending ? "Registering…" : "Register for this event"}
        </Button>
      }
    >
      <EventSummary
        event={event}
        capacityLabel={`${event.placesRemaining} of ${event.capacity} ${event.capacity === 1 ? "place" : "places"} left`}
      />
    </ConfirmDialog>
  );
}

function InfoRow({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-4.5">
        {icon}
      </div>
      <div className="min-w-0">
        <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {label}
        </dt>
        {children}
      </div>
    </div>
  );
}

function PanelMessage({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-muted/70 p-4" role="status">
      <div className="mt-0.5 text-muted-foreground [&_svg]:size-5">{icon}</div>
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}

function Notice({
  tone,
  icon,
  title,
  children,
}: {
  tone: "danger" | "muted";
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  const styles =
    tone === "danger"
      ? "border-coral/40 bg-white text-coral [&_svg]:text-coral"
      : "border-hairline bg-surface-soft text-muted-foreground [&_svg]:text-muted-foreground";
  return (
    <div className={`mb-8 flex items-start gap-3 rounded-xl border p-4 ${styles}`} role="status">
      <div className="mt-0.5 [&_svg]:size-5">{icon}</div>
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm opacity-80">{children}</p>
      </div>
    </div>
  );
}
