"use client";

import { useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, Globe2, Loader2, Save } from "lucide-react";
import { z } from "zod";
import { FormField, fieldAria, firstErrors } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, errorMessage } from "@/lib/api-client";
import {
  formatEventDateTime,
  getBrowserTimeZone,
  listTimeZones,
  zonedWallTimeToUtc,
  zonesDiffer,
} from "@/lib/time";
import { eventFormSchema, eventFormToPayload, type EventFormValues } from "@/validators/event";

export type EventPayload = ReturnType<typeof eventFormToPayload>;

type Props = {
  initial?: EventFormValues;
  submitLabel: string;
  /** Edit mode only sends startsAt when the schedule actually changed. */
  mode: "create" | "edit";
  onSubmit: (payload: Partial<EventPayload>) => Promise<unknown>;
  cancelHref: string;
};

function emptyValues(): EventFormValues {
  return {
    title: "",
    description: "",
    date: "",
    time: "18:00",
    timeZone: getBrowserTimeZone(),
    location: "",
    capacity: "50",
  };
}

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-transparent px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20";

export function EventForm({ initial, submitLabel, mode, onSubmit, cancelHref }: Props) {
  const [values, setValues] = useState<EventFormValues>(() => initial ?? emptyValues());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // cacheComponents keeps a page alive (hidden by React <Activity>) after you
  // navigate away, so without this, Cancel and coming back would show the old
  // values and validation errors. The cleanup runs when the page is hidden, so
  // every visit starts from a clean form.
  const initialRef = useRef(initial);
  useLayoutEffect(() => {
    initialRef.current = initial;
  }, [initial]);
  useLayoutEffect(() => {
    return () => {
      setValues(initialRef.current ?? emptyValues());
      setErrors({});
      setServerError(null);
      setPending(false);
    };
  }, []);

  const zones = useMemo(() => {
    const list = listTimeZones();
    const current = String(values.timeZone);
    return list.includes(current) ? list : [current, ...list];
  }, [values.timeZone]);

  const set = (key: keyof EventFormValues) => (value: string) =>
    setValues((v) => ({ ...v, [key]: value }));

  const scheduleChanged =
    mode === "create" ||
    values.date !== initial?.date ||
    values.time !== initial?.time ||
    values.timeZone !== initial?.timeZone;

  // Live preview of the instant that will be stored, to make zone handling visible.
  const preview = useMemo(() => {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(String(values.date)) ||
      !/^\d{2}:\d{2}$/.test(String(values.time))
    ) {
      return null;
    }
    try {
      const utc = zonedWallTimeToUtc(
        String(values.date),
        String(values.time),
        String(values.timeZone),
      );
      if (Number.isNaN(utc.getTime())) return null;
      const viewer = getBrowserTimeZone();
      return {
        utc,
        event: formatEventDateTime(utc, String(values.timeZone)),
        local: zonesDiffer(utc, String(values.timeZone), viewer)
          ? formatEventDateTime(utc, viewer)
          : null,
      };
    } catch {
      return null;
    }
  }, [values.date, values.time, values.timeZone]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const parsed = eventFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(firstErrors(z.flattenError(parsed.error).fieldErrors));
      return;
    }
    const payload = eventFormToPayload(parsed.data);
    if (scheduleChanged && new Date(payload.startsAt).getTime() <= Date.now()) {
      setErrors({ date: "Choose a date and time in the future" });
      return;
    }
    setErrors({});

    const body: Partial<EventPayload> = { ...payload };
    if (!scheduleChanged) {
      delete body.startsAt;
      delete body.timeZone;
    }

    setPending(true);
    try {
      await onSubmit(body);
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldErrors = firstErrors(err.fieldErrors);
        if (fieldErrors.startsAt) fieldErrors.date = fieldErrors.startsAt;
        setErrors(fieldErrors);
      }
      setServerError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-4 text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-medium">Couldn&apos;t save the event</p>
            <p className="text-sm">{serverError}</p>
          </div>
        </div>
      )}

      <Section title="Basics" description="What is the event and what should people expect?">
        <FormField required id="title" label="Title" error={errors.title}>
          <Input
            {...fieldAria("title", errors.title)}
            className="h-11"
            maxLength={150}
            value={String(values.title)}
            onChange={(e) => set("title")(e.target.value)}
            placeholder="e.g. Product Design Summit"
          />
        </FormField>
        <FormField
          required
          id="description"
          label="Description"
          error={errors.description}
          hint={`${String(values.description).length} / 5000 characters`}
        >
          <Textarea
            {...fieldAria("description", errors.description, true)}
            rows={6}
            maxLength={5000}
            value={String(values.description)}
            onChange={(e) => set("description")(e.target.value)}
            placeholder="Agenda, speakers, what to bring…"
          />
        </FormField>
      </Section>

      <Section
        title="Schedule"
        description="Enter the local time at the venue and pick its time zone."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField required id="date" label="Date" error={errors.date}>
            <Input
              {...fieldAria("date", errors.date)}
              type="date"
              className="h-11"
              value={String(values.date)}
              onChange={(e) => set("date")(e.target.value)}
            />
          </FormField>
          <FormField required id="time" label="Start time" error={errors.time}>
            <Input
              {...fieldAria("time", errors.time)}
              type="time"
              className="h-11"
              value={String(values.time)}
              onChange={(e) => set("time")(e.target.value)}
            />
          </FormField>
        </div>
        <FormField required id="timeZone" label="Time zone" error={errors.timeZone}>
          <select
            {...fieldAria("timeZone", errors.timeZone)}
            className={selectClass}
            value={String(values.timeZone)}
            onChange={(e) => set("timeZone")(e.target.value)}
          >
            {zones.map((z) => (
              <option key={z} value={z}>
                {z.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </FormField>
        {preview && (
          <div className="flex items-start gap-3 rounded-xl bg-primary/5 p-4 text-sm">
            <Globe2 className="mt-0.5 size-4 shrink-0 text-primary" />
            <div>
              <p>
                Attendees will see <span className="font-medium">{preview.event}</span>
              </p>
              {preview.local && (
                <p className="text-muted-foreground">That&apos;s {preview.local} for you.</p>
              )}
            </div>
          </div>
        )}
      </Section>

      <Section
        title="Venue and capacity"
        description="Where it happens and how many people can attend."
      >
        <FormField required id="location" label="Location" error={errors.location}>
          <Input
            {...fieldAria("location", errors.location)}
            className="h-11"
            maxLength={250}
            value={String(values.location)}
            onChange={(e) => set("location")(e.target.value)}
            placeholder="Venue name and city, or Online"
          />
        </FormField>
        <FormField
          required
          id="capacity"
          label="Capacity"
          error={errors.capacity}
          hint="Maximum number of attendees. It can't be lower than current registrations."
        >
          <Input
            {...fieldAria("capacity", errors.capacity, true)}
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            className="h-11 max-w-40"
            value={String(values.capacity)}
            onChange={(e) => set("capacity")(e.target.value)}
          />
        </FormField>
      </Section>

      <div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
        <Button asChild variant="outline" size="lg" className="h-11">
          <Link href={cancelHref}>Cancel</Link>
        </Button>
        <Button type="submit" size="lg" className="h-11 px-6" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Save />}
          {pending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-6 rounded-card border bg-card p-6 md:grid-cols-[220px_1fr]">
      <div>
        <h2 className="font-heading font-medium">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}
