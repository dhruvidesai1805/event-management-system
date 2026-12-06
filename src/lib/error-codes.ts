/** Machine-readable error codes shared by the API and the client. */
export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "INVALID_JSON",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "EMAIL_IN_USE",
  "INVALID_CREDENTIALS",
  "ALREADY_REGISTERED",
  "EVENT_FULL",
  "EVENT_CANCELED",
  "EVENT_STARTED",
  "EVENT_NOT_AVAILABLE",
  "ALREADY_CANCELED",
  "CAPACITY_BELOW_REGISTRATIONS",
  "INVALID_STATUS_TRANSITION",
  "TRANSACTION_FAILED",
  "INTERNAL_ERROR",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export type ApiErrorBody = {
  error: { code: ErrorCode; message: string; details?: Record<string, unknown> };
};

/** Friendly fallback copy for the UI when the server message is not suitable. */
export const FRIENDLY_ERROR_MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: "Some fields need your attention.",
  INVALID_JSON: "The request could not be read. Please try again.",
  UNAUTHENTICATED: "Please log in to continue.",
  FORBIDDEN: "You don't have permission to do that.",
  NOT_FOUND: "We couldn't find what you were looking for.",
  EMAIL_IN_USE: "An account with this email already exists.",
  INVALID_CREDENTIALS: "Incorrect email or password.",
  ALREADY_REGISTERED: "You're already registered for this event.",
  EVENT_FULL: "Sorry, this event is full.",
  EVENT_CANCELED: "This event has been canceled.",
  EVENT_STARTED: "This event has already started.",
  EVENT_NOT_AVAILABLE: "This event is not available.",
  ALREADY_CANCELED: "This registration was already canceled.",
  CAPACITY_BELOW_REGISTRATIONS: "Capacity can't be lower than the current registrations.",
  INVALID_STATUS_TRANSITION: "That status change isn't allowed.",
  TRANSACTION_FAILED: "The server was busy. Please try again.",
  INTERNAL_ERROR: "Something went wrong on our side. Please try again.",
};
