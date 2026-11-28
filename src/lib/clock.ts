"use client";

import { useSyncExternalStore } from "react";
import { DEMO_NOW } from "@/data/demo/activity";

/**
 * The current time for relative labels ("3h ago", "in 2d").
 *
 * Pages are prerendered, and reading the clock during prerender is not
 * allowed (and would freeze the build time into the HTML). So the server
 * snapshot is a fixed reference, and the browser switches to the real
 * device clock right after hydration, refreshing every 30 seconds.
 * Values are rounded to the minute so repeated reads are stable.
 */

const SERVER_NOW = new Date(DEMO_NOW).getTime();
const minute = () => Math.floor(Date.now() / 60_000) * 60_000;

function subscribe(callback: () => void) {
  const id = window.setInterval(callback, 30_000);
  return () => window.clearInterval(id);
}

/** Current time in ms (minute precision). */
export function useNowMs(): number {
  return useSyncExternalStore(subscribe, minute, () => SERVER_NOW);
}

/** Current time as an ISO string (minute precision). */
export function useNow(): string {
  return new Date(useNowMs()).toISOString();
}

/** Real current time for event handlers (never call during render). */
export function nowIso(): string {
  return new Date().toISOString();
}
