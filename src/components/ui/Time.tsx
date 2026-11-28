"use client";

import { useNow } from "@/lib/clock";
import { describeDeadline, formatRelative } from "@/lib/format";

/** "3h ago" / "in 2d", kept current against the device clock. */
export function RelativeTime({ at, className }: { at: string; className?: string }) {
  const now = useNow();
  return (
    <time dateTime={at} title={new Date(at).toUTCString()} className={className}>
      {formatRelative(at, now)}
    </time>
  );
}

const longDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

/** Today's date and time in UTC, e.g. "Sat 28 Nov 2026, 18:42 UTC". */
export function LiveDate({ className }: { className?: string }) {
  const now = useNow();
  return <span className={className}>{longDate.format(new Date(now))} UTC</span>;
}

/** "in 3d" / "2d overdue" against the device clock. */
export function DeadlineText({ at, className }: { at: string; className?: string }) {
  const now = useNow();
  return <span className={className}>{describeDeadline(at, now).label}</span>;
}
