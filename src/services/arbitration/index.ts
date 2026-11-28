import type { Settlement, Verdict } from "@/types/domain";

/**
 * Arbitration service — AI evaluation boundary.
 *
 * Demo engine. Verdicts in this build come from fixtures, not a live model.
 * Approval is a local state transition only; it never executes a settlement.
 */

export const ARBITER_ENGINE = {
  name: "Plumbline Arbiter",
  mode: "demo" as const,
  description: "Fixture-backed demo engine. No model is called in this build.",
};

/** Splits an escrow amount by the worker percentage, rounded to cents. */
export function computeSplit(amount: number, workerPercent: number) {
  const worker = Math.round(amount * workerPercent) / 100;
  return { worker, buyer: Math.round((amount - worker) * 100) / 100 };
}

/**
 * Demo approval: moves a proposed settlement to "awaiting_authorization".
 * Execution still requires the escrow program, which is not connected.
 */
export function approveProposedSettlement(settlement: Settlement, at: string): Settlement {
  if (settlement.status !== "proposed") return settlement;
  return {
    ...settlement,
    status: "awaiting_authorization",
    updatedAt: at,
    authorizers: settlement.authorizers.map((a) =>
      a.label.startsWith("Objection") ? { ...a, state: "signed" } : a,
    ),
  };
}

export function verdictLabel(v: Verdict) {
  if (v.outcome === "release") return "Release funds to worker";
  if (v.outcome === "refund") return "Refund buyer";
  return "Partial settlement";
}
