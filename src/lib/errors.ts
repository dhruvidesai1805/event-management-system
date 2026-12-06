import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import type { ApiErrorBody, ErrorCode } from "@/lib/error-codes";

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly status: number,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const errors = {
  unauthenticated: () => new AppError("UNAUTHENTICATED", 401, "Please log in to continue."),
  forbidden: (message = "You don't have permission to do that.") =>
    new AppError("FORBIDDEN", 403, message),
  notFound: (message = "Not found.") => new AppError("NOT_FOUND", 404, message),
  validation: (fieldErrors: Record<string, string[]>, message = "Some fields are invalid.") =>
    new AppError("VALIDATION_ERROR", 400, message, { fieldErrors }),
};

export function errorBody(
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): ApiErrorBody {
  return { error: { code, message, ...(details ? { details } : {}) } };
}

/**
 * The one place route handlers turn thrown errors into JSON responses.
 * Unknown errors are logged server-side and never leak stack traces.
 */
export function handleRouteError(err: unknown): NextResponse<ApiErrorBody> {
  // Let Next.js internal control-flow errors (e.g. prerender interruption) through.
  unstable_rethrow(err);
  if (err instanceof AppError) {
    return NextResponse.json(errorBody(err.code, err.message, err.details), {
      status: err.status,
    });
  }
  if (err instanceof ZodError) {
    const { fieldErrors, formErrors } = z.flattenError(err);
    return NextResponse.json(
      errorBody("VALIDATION_ERROR", "Some fields are invalid.", { fieldErrors, formErrors }),
      { status: 400 },
    );
  }
  console.error("[api] unexpected error", err);
  return NextResponse.json(errorBody("INTERNAL_ERROR", "Something went wrong."), { status: 500 });
}

/** Parses a JSON request body, mapping malformed JSON to a 400. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError("INVALID_JSON", 400, "Request body must be valid JSON.");
  }
}
