import { z } from "zod";
import { USER_ROLES } from "@/models/roles";
import { missingOr, requiredMessage, requiredText } from "@/validators/required";

export const emailSchema = requiredText("Email")
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

export const signupSchema = z.object({
  name: requiredText("Full name").max(100, "Full name must be at most 100 characters"),
  email: emailSchema,
  password: z
    .string({ error: missingOr("Password", "Password must be text") })
    .min(1, { error: requiredMessage("Password"), abort: true })
    .min(8, "Password must be at least 8 characters")
    // bcrypt only uses the first 72 bytes; reject longer input instead of truncating silently.
    .max(72, "Password must be at most 72 characters"),
  role: z.enum(USER_ROLES, { error: "Choose organizer or attendee" }),
});

export const loginSchema = z.object({
  email: emailSchema,
  // Not trimmed: spaces can be part of a password.
  password: z
    .string({ error: missingOr("Password", "Password must be text") })
    .min(1, requiredMessage("Password")),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
