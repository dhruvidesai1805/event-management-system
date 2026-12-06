/**
 * The single source of truth for event timing and availability rules.
 * Used by services, serializers and the UI so every layer agrees.
 */
export type EventRuleInput = {
  status: "draft" | "published" | "canceled";
  startsAt: Date | string;
  capacity: number;
  registeredCount: number;
};

function toTime(value: Date | string): number {
  return (typeof value === "string" ? new Date(value) : value).getTime();
}

export function isUpcoming(event: Pick<EventRuleInput, "startsAt">, now = new Date()): boolean {
  return toTime(event.startsAt) > now.getTime();
}

export function isStarted(event: Pick<EventRuleInput, "startsAt">, now = new Date()): boolean {
  return toTime(event.startsAt) <= now.getTime();
}

export function placesRemaining(
  event: Pick<EventRuleInput, "capacity" | "registeredCount">,
): number {
  return Math.max(0, event.capacity - event.registeredCount);
}

export function isOpenForRegistration(event: EventRuleInput, now = new Date()): boolean {
  return (
    event.status === "published" && isUpcoming(event, now) && event.registeredCount < event.capacity
  );
}
