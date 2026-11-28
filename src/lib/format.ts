/**
 * Formatting helpers. All dates render in UTC with a fixed locale so server
 * and client output always match.
 */

const usdc2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatUsdc(value: number) {
  return usdc2.format(value);
}

export function formatPercent(value: number, digits = 0) {
  if (!Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(digits)}%`;
}

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const dateYearFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });
const weekdayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

export function formatDate(iso: string, withYear = false) {
  return (withYear ? dateYearFmt : dateFmt).format(new Date(iso));
}

export function formatTime(iso: string) {
  return `${timeFmt.format(new Date(iso))} UTC`;
}

export function formatDateTime(iso: string) {
  return `${dateFmt.format(new Date(iso))}, ${timeFmt.format(new Date(iso))}`;
}

export function formatWeekday(iso: string) {
  return weekdayFmt.format(new Date(iso));
}

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Relative to `now` (pass useNow() from lib/clock in components). */
export function formatRelative(iso: string, now: string) {
  const diff = new Date(now).getTime() - new Date(iso).getTime();
  const abs = Math.abs(diff);
  const future = diff < 0;
  let text: string;
  if (abs < MIN) text = "just now";
  else if (abs < HOUR) text = `${Math.round(abs / MIN)}m`;
  else if (abs < DAY) text = `${Math.round(abs / HOUR)}h`;
  else text = `${Math.round(abs / DAY)}d`;
  if (text === "just now") return text;
  return future ? `in ${text}` : `${text} ago`;
}

/** Deadline description relative to `now`. */
export function describeDeadline(iso: string, now: string) {
  const diff = new Date(iso).getTime() - new Date(now).getTime();
  if (diff < 0) return { label: `${formatRelative(iso, now).replace(" ago", "")} overdue`, overdue: true, soon: false };
  return { label: `in ${formatRelative(iso, now).replace("in ", "")}`, overdue: false, soon: diff < DAY };
}

export function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}
