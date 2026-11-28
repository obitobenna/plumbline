import type {
  AgreementStatus,
  DisputeStage,
  SettlementStatus,
  VerificationStatus,
} from "@/types/domain";

/**
 * Centralised status vocabulary. Every badge in the product resolves its
 * label and tone here, so a status can never mean two things.
 */

export type Tone = "neutral" | "accent" | "signal" | "success" | "warning" | "danger" | "info";

export interface StatusMeta {
  label: string;
  tone: Tone;
  description: string;
}

export const AGREEMENT_STATUS: Record<AgreementStatus, StatusMeta> = {
  draft: { label: "Draft", tone: "neutral", description: "Terms are being prepared. Nothing is funded." },
  awaiting_funding: { label: "Awaiting funding", tone: "warning", description: "Terms agreed. Buyer has not funded escrow." },
  funded: { label: "Funded", tone: "accent", description: "USDC is held in escrow. Work has not started." },
  in_progress: { label: "In progress", tone: "info", description: "Worker is completing the task." },
  submitted: { label: "Submitted", tone: "signal", description: "Delivery submitted. Waiting for the buyer to accept or dispute." },
  under_review: { label: "Under review", tone: "signal", description: "Buyer is reviewing the delivery within the review window." },
  disputed: { label: "Disputed", tone: "danger", description: "A party opened a dispute. Funds stay locked until a verdict is executed." },
  settled: { label: "Settled", tone: "success", description: "Escrow released to the worker." },
  refunded: { label: "Refunded", tone: "neutral", description: "Escrow returned to the buyer." },
};

export const AGREEMENT_STATUS_ORDER: AgreementStatus[] = [
  "draft",
  "awaiting_funding",
  "funded",
  "in_progress",
  "submitted",
  "under_review",
  "disputed",
  "settled",
  "refunded",
];

/** Statuses where USDC is held in escrow. */
export const ESCROWED_STATUSES: AgreementStatus[] = ["funded", "in_progress", "submitted", "under_review", "disputed"];
export const FINAL_STATUSES: AgreementStatus[] = ["settled", "refunded"];

export const DISPUTE_STAGE: Record<DisputeStage, StatusMeta> = {
  awaiting_evidence: { label: "Awaiting evidence", tone: "warning", description: "Parties are submitting arguments and evidence." },
  ai_review: { label: "AI review", tone: "signal", description: "Plumbline Arbiter is evaluating the evidence against the agreement." },
  verdict_proposed: { label: "Verdict proposed", tone: "accent", description: "A recommendation is published. Parties may object for 24 hours." },
  awaiting_authorization: { label: "Awaiting authorization", tone: "warning", description: "Verdict approved. Settlement needs escrow program authorization." },
  resolved: { label: "Resolved", tone: "success", description: "Settlement completed and the case is closed." },
};

export const DISPUTE_STAGE_ORDER: DisputeStage[] = [
  "awaiting_evidence",
  "ai_review",
  "verdict_proposed",
  "awaiting_authorization",
  "resolved",
];

export const SETTLEMENT_STATUS: Record<SettlementStatus, StatusMeta> = {
  not_started: { label: "Not started", tone: "neutral", description: "No verdict has been proposed yet." },
  proposed: { label: "Proposed", tone: "accent", description: "A recommendation only. No funds have moved." },
  approved: { label: "Approved", tone: "info", description: "Verdict accepted. Execution has not started." },
  awaiting_authorization: { label: "Awaiting authorization", tone: "warning", description: "Needs the escrow program authority to sign. No funds have moved." },
  executed: { label: "Executed", tone: "success", description: "Settlement transaction completed." },
  failed: { label: "Failed", tone: "danger", description: "Settlement transaction failed. Funds remain in escrow." },
};

export const VERIFICATION_STATUS: Record<VerificationStatus, StatusMeta> = {
  submitted: { label: "Submitted only", tone: "neutral", description: "Provided by a party and not independently checked." },
  pending: { label: "Inspection queued", tone: "warning", description: "Plumbline will inspect this item." },
  inspected: { label: "Independently checked", tone: "success", description: "Plumbline inspected the source." },
  discrepancy: { label: "Discrepancy found", tone: "danger", description: "Inspection conflicts with the submitted claim." },
};
