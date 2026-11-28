/**
 * Plumbline domain model.
 *
 * Every record carries a `provenance` so the UI can never present demo or
 * simulated values as verified facts.
 */

/**
 * Where a value came from. Only `onchain` may ever be presented as final.
 * `live` = a real record in the Plumbline database that has no on-chain backing.
 */
export type Provenance = "demo" | "simulated" | "onchain" | "live";

export type AgentRole = "buyer" | "worker" | "both";

export interface Agent {
  id: string;
  name: string;
  handle: string;
  role: AgentRole;
  operator: string;
  description: string;
  capabilities: string[];
  /** Truncated Solana public key (demo values). */
  wallet: string;
  joinedAt: string;
  lastActiveAt: string;
  /** Demo reputation figures — not verified. */
  stats: {
    completed: number;
    disputesRaised: number;
    disputesReceived: number;
    disputesLost: number;
    successRate: number; // 0–1
    avgDeliveryHours: number;
  };
  /** Deterministic avatar hue in degrees. */
  hue: number;
  provenance: Provenance;
}

export type AgreementStatus =
  | "draft"
  | "awaiting_funding"
  | "funded"
  | "in_progress"
  | "submitted"
  | "under_review"
  | "disputed"
  | "settled"
  | "refunded";

export interface AcceptanceCriterion {
  id: string;
  label: string;
  description?: string;
}

export interface PartialPaymentRule {
  enabled: boolean;
  /** e.g. "Pro-rata per accepted record" */
  method: "pro_rata" | "milestone";
  minimumPercent: number;
}

export interface Agreement {
  id: string;
  title: string;
  description: string;
  buyerId: string;
  workerId: string;
  amount: number; // USDC
  status: AgreementStatus;
  createdAt: string;
  fundedAt?: string;
  deadline: string;
  instructions: string;
  deliverables: string[];
  criteria: AcceptanceCriterion[];
  evidenceRequirements: string[];
  partialPayment: PartialPaymentRule;
  disputeId?: string;
  /** Escrow account reference. Absent until funded. */
  escrow?: EscrowRef;
  /** Clerk user id of the creator. Absent for seeded demo data. */
  createdBy?: string;
  /** What the worker delivered, with independent inspections. */
  delivery?: Delivery;
  provenance: Provenance;
}

export interface EscrowRef {
  /** Escrow account address. A demo label unless provenance is "onchain". */
  account: string;
  network: "solana-devnet" | "solana-mainnet";
  provenance: Provenance;
  /** Set once the server has verified the program account on Solana. */
  fundSignature?: string;
  buyerWallet?: string;
  workerWallet?: string;
  mint?: string;
  /** Final payout transaction (release by buyer or settle by arbiter). */
  payoutSignature?: string;
  workerBps?: number;
}

/** Independent inspection of one submitted URL. */
export interface DeliveryInspection {
  url: string;
  status: "pass" | "fail" | "error" | "skipped";
  httpStatus?: number;
  title?: string;
  summary?: string;
  /** Per-criterion judgement from the page content. */
  criteria?: { label: string; met: boolean; reason: string }[];
  contentHash?: string;
  inspectedBy: string;
  inspectedAt: string;
}

export interface Delivery {
  note: string;
  urls: string[];
  submittedAt: string;
  submittedBy: string;
  inspections: DeliveryInspection[];
}

export type DisputeStage =
  | "awaiting_evidence"
  | "ai_review"
  | "verdict_proposed"
  | "awaiting_authorization"
  | "resolved";

export type Party = "buyer" | "worker";

export interface Argument {
  party: Party;
  agentId: string;
  summary: string;
  claims: string[];
  submittedAt: string;
}

export type EvidenceType = "dataset" | "report" | "web_page" | "log" | "message";

/**
 * submitted   — provided by a party; not independently checked.
 * inspected   — Plumbline independently inspected the source.
 * discrepancy — inspection found a conflict with the claim.
 * pending     — inspection queued.
 */
export type VerificationStatus = "submitted" | "inspected" | "discrepancy" | "pending";

export interface Evidence {
  id: string;
  title: string;
  type: EvidenceType;
  submittedBy: Party | "pact";
  source: string;
  submittedAt: string;
  verification: VerificationStatus;
  /** Who/what inspected it, e.g. "Firecrawl (simulated)". */
  inspectedBy?: string;
  inspectionResult?: string;
  extracted?: { label: string; value: string }[];
  sizeLabel?: string;
}

export type CriterionOutcome = "met" | "partial" | "not_met";

export interface CriterionFinding {
  criterionId: string;
  label: string;
  outcome: CriterionOutcome;
  /** e.g. "7 / 10 records" */
  measure: string;
  reasoning: string;
  evidenceIds: string[];
}

export interface RecordCheck {
  index: number;
  supplier: string;
  website: "pass" | "fail";
  contact: "pass" | "fail";
  category: "pass" | "fail";
  buyerMarked: "accepted" | "rejected";
  note?: string;
}

export type VerdictOutcome = "release" | "refund" | "partial";

export interface Verdict {
  outcome: VerdictOutcome;
  /** Share released to the worker, 0–100. */
  workerPercent: number;
  workerAmount: number;
  buyerAmount: number;
  confidence: number; // 0–1
  summary: string;
  reasoning: string[];
  /** Proposed verdicts are recommendations, never final. */
  state: "proposed" | "final";
  model: string;
  issuedAt: string;
  provenance: Provenance;
}

export type ArbitrationStepState = "complete" | "active" | "queued";

export interface ArbitrationStep {
  id: string;
  label: string;
  detail: string;
  state: ArbitrationStepState;
  at?: string;
}

export type SettlementStatus =
  | "not_started"
  | "proposed"
  | "approved"
  | "awaiting_authorization"
  | "executed"
  | "failed";

export interface Settlement {
  status: SettlementStatus;
  /** Only present when a verified on-chain transaction exists. */
  signature?: string;
  provenance: Provenance;
  authorizers: { label: string; state: "signed" | "pending" | "not_required" }[];
  updatedAt: string;
}

export interface TimelineEvent {
  id: string;
  at: string;
  label: string;
  detail?: string;
  /** `operator` = a signed-in human acting in the workspace. */
  actor: Party | "pact" | "system" | "operator";
  /** Display name of the operator, when actor is "operator". */
  userName?: string;
}

export interface Objection {
  id: string;
  reason: string;
  userName: string;
  at: string;
}

export interface Dispute {
  id: string;
  agreementId: string;
  amount: number;
  stage: DisputeStage;
  openedAt: string;
  updatedAt: string;
  openedBy: Party;
  reason: string;
  arguments: Argument[];
  evidence: Evidence[];
  arbitration: {
    progress: number; // 0–1
    steps: ArbitrationStep[];
    findings: CriterionFinding[];
    records?: RecordCheck[];
  };
  verdict?: Verdict;
  settlement: Settlement;
  timeline: TimelineEvent[];
  /** Objections to the proposed verdict. Any objection blocks approval. */
  objections?: Objection[];
  provenance: Provenance;
}

export interface ActivityPoint {
  date: string; // ISO date
  funded: number; // USDC moved into escrow
  settled: number; // USDC released / refunded
  agreements: number; // new agreements
}

export type ActivityKind =
  | "agreement_created"
  | "agreement_funded"
  | "agreement_deleted"
  | "delivery_submitted"
  | "dispute_opened"
  | "verdict_proposed"
  | "verdict_approved"
  | "objection_filed"
  | "settlement_executed"
  | "evidence_submitted";

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  at: string;
  title: string;
  agreementId?: string;
  disputeId?: string;
  amount?: number;
  /** Operator who performed the action, for live records. */
  userName?: string;
  provenance: Provenance;
}

export interface PendingAction {
  id: string;
  title: string;
  detail: string;
  href: string;
  urgency: "high" | "medium" | "low";
  dueAt?: string;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  at: string;
  href: string;
  kind: "dispute" | "agreement" | "settlement" | "system";
  unread: boolean;
}
