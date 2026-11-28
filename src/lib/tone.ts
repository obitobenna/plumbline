import type { Tone } from "@/lib/status";

/** Tone → class tokens. The only place status colours are mapped. */
export const TONE_BADGE: Record<Tone, string> = {
  neutral: "text-ink-2 bg-tint/[0.04] ring-tint/10",
  accent: "text-accent-ink bg-accent/10 ring-accent/25",
  signal: "text-signal-ink bg-signal/[0.08] ring-signal/20",
  success: "text-success bg-success/10 ring-success/20",
  warning: "text-warning bg-warning/10 ring-warning/20",
  danger: "text-danger bg-danger/10 ring-danger/20",
  info: "text-info bg-info/10 ring-info/20",
};

export const TONE_DOT: Record<Tone, string> = {
  neutral: "bg-ink-3",
  accent: "bg-accent",
  signal: "bg-signal",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
};

export const TONE_TEXT: Record<Tone, string> = {
  neutral: "text-ink-2",
  accent: "text-accent-ink",
  signal: "text-signal-ink",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
};
