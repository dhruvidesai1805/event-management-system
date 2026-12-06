import { z } from "zod";

const envSchema = z.object({
  MONGODB_URI: z
    .string({ error: "MONGODB_URI is required (see .env.example)" })
    .min(1, "MONGODB_URI is required (see .env.example)")
    .refine(
      (uri) => !(uri.startsWith("mongodb+srv://") && /[?&]directConnection=/i.test(uri)),
      "mongodb+srv:// URIs (Atlas) must not include directConnection; remove it (and replicaSet=rs0, which is only for the local Docker set)",
    ),
  JWT_SECRET: z
    .string({ error: "JWT_SECRET is required (see .env.example)" })
    .min(32, "JWT_SECRET must be at least 32 characters long"),
  SESSION_COOKIE_NAME: z.string().min(1).default("event_session"),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(24),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

/**
 * Validates environment variables on first use and fails fast with a readable
 * message. Evaluated lazily so `next build` does not need a database URL.
 */
export function getEnv(): Env {
  if (cached) return cached;
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  cached = result.data;
  return cached;
}

/** Test helper: forget the cached env after process.env changes. */
export function resetEnvCache() {
  cached = null;
}
