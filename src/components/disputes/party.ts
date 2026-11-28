import type { Party } from "@/types/domain";

/**
 * Party identity colours — mirror the two brackets of the Plumbline mark.
 * Buyer = violet (accent), worker = cyan (signal), Plumbline = neutral ink.
 */
export const PARTY = {
  buyer: {
    label: "Buyer",
    bar: "bg-accent",
    text: "text-accent-ink",
    ring: "ring-accent/25",
    soft: "bg-accent/[0.06]",
  },
  worker: {
    label: "Worker",
    bar: "bg-signal",
    text: "text-signal-ink",
    ring: "ring-signal/25",
    soft: "bg-signal/[0.05]",
  },
  pact: {
    label: "Plumbline",
    bar: "bg-ink-2",
    text: "text-ink",
    ring: "ring-line-3",
    soft: "bg-tint/[0.03]",
  },
} as const satisfies Record<Party | "pact", unknown>;
