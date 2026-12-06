import { FRIENDLY_ERROR_MESSAGES, type ApiErrorBody, type ErrorCode } from "@/lib/error-codes";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Zod field errors from a 400, or field hints attached to a 409. */
  get fieldErrors(): Record<string, string[]> {
    const value = this.details?.fieldErrors;
    return value && typeof value === "object" ? (value as Record<string, string[]>) : {};
  }
}

export async function apiFetch<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? "GET",
      headers: init.body === undefined ? undefined : { "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "INTERNAL_ERROR", "Network error. Check your connection and try again.");
  }

  const data = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    const error = (data as ApiErrorBody | null)?.error;
    const code = error?.code ?? "INTERNAL_ERROR";
    throw new ApiError(
      res.status,
      code,
      error?.message ?? FRIENDLY_ERROR_MESSAGES[code] ?? "Something went wrong.",
      error?.details,
    );
  }
  return data as T;
}

/** Message for toasts: the server's message, or friendly copy for its code. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message || FRIENDLY_ERROR_MESSAGES[err.code];
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}
