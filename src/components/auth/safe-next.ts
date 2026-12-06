/** Only allow same-site relative redirects after login (no open redirects). */
export function safeNext(next: string | null, fallback: string): string {
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return fallback;
}
