import { z } from "zod";

/**
 * One wording for every form: an empty field always says "<Label> is required".
 * The check aborts on failure, so rules for a filled-in value ("at least 8
 * characters", "valid email") only appear once the user has typed something.
 */
export const requiredMessage = (label: string) => `${label} is required`;

/**
 * Type-error message: "<Label> is required" when the value is missing,
 * otherwise `wrongType` (an API client sent, say, a number for a text field).
 */
export function missingOr(label: string, wrongType: string) {
  return (issue: { input?: unknown }) =>
    issue.input === undefined || issue.input === null ? requiredMessage(label) : wrongType;
}

export function requiredText(label: string) {
  return z
    .string({ error: missingOr(label, `${label} must be text`) })
    .trim()
    .min(1, { error: requiredMessage(label), abort: true });
}
