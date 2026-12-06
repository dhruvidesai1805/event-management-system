// Kept separate from the Mongoose model so client code can import the roles
// without pulling Mongoose into the browser bundle.
export const USER_ROLES = ["organizer", "attendee"] as const;
export type UserRole = (typeof USER_ROLES)[number];
