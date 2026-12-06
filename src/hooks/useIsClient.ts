"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * True only in the browser. Lets date-dependent UI (today, the viewer's month)
 * render after hydration, so it never mismatches the server render, and keeps
 * `new Date()` out of prerendering, which Cache Components forbids.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
