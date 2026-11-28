import { ESCROWED_STATUSES, FINAL_STATUSES } from "@/lib/status";
import type { ActivityItem, Agreement, Dispute, DisputeStage } from "@/types/domain";

/**
 * Pure visibility rules and summaries for a viewer's workspace.
 * Demo viewers see the sample data plus their own records; real users see only their own.
 */

export interface ViewerScope {
  userId: string | null;
  isDemo: boolean;
}

/**
 * Real users see only what they created. Demo viewers additionally see the
 * shared sample data (rows with no owner) — but never another user's records.
 * With no signed-in identity at all (auth not configured), everything is visible.
 */
export function canAccessAgreement(a: Pick<Agreement, "createdBy">, v: ViewerScope): boolean {
  if (v.userId === null) return v.isDemo;
  if (a.createdBy === v.userId) return true;
  return v.isDemo && !a.createdBy;
}

export function visibleAgreements(all: Agreement[], v: ViewerScope): Agreement[] {
  return all.filter((a) => canAccessAgreement(a, v));
}

export function visibleDisputes(all: Dispute[], agreements: Agreement[]): Dispute[] {
  const ids = new Set(agreements.map((a) => a.id));
  return all.filter((d) => ids.has(d.agreementId));
}

export function visibleActivity(all: ActivityItem[], agreements: Agreement[], disputes: Dispute[], v: ViewerScope): ActivityItem[] {
  if (v.isDemo && v.userId === null) return all;
  const a = new Set(agreements.map((x) => x.id));
  const d = new Set(disputes.map((x) => x.id));
  return all.filter((i) => (i.agreementId && a.has(i.agreementId)) || (i.disputeId && d.has(i.disputeId)));
}

export interface PortfolioSummary {
  securedUsdc: number;
  securedCount: number;
  activeCount: number;
  needsAttention: number;
  pendingDisputes: number;
  disputedUsdc: number;
  completedCount: number;
  completedUsdc: number;
}

const sum = (list: Agreement[]) => list.reduce((t, a) => t + a.amount, 0);

export function summarizePortfolio(agreements: Agreement[]): PortfolioSummary {
  const escrowed = agreements.filter((a) => ESCROWED_STATUSES.includes(a.status));
  const active = agreements.filter((a) => a.status !== "draft" && !FINAL_STATUSES.includes(a.status));
  const disputed = agreements.filter((a) => a.status === "disputed");
  const completed = agreements.filter((a) => FINAL_STATUSES.includes(a.status));
  return {
    securedUsdc: sum(escrowed),
    securedCount: escrowed.length,
    activeCount: active.length,
    needsAttention: agreements.filter((a) => ["submitted", "awaiting_funding", "disputed"].includes(a.status)).length,
    pendingDisputes: disputed.length,
    disputedUsdc: sum(disputed),
    completedCount: completed.length,
    completedUsdc: sum(completed),
  };
}

export interface DisputeSummary {
  open: number;
  inReview: number;
  awaitingEvidence: number;
  resolved: number;
  disputedUsdc: number;
}

const OPEN_STAGES: DisputeStage[] = ["awaiting_evidence", "ai_review", "verdict_proposed", "awaiting_authorization"];

export function summarizeDisputes(disputes: Dispute[]): DisputeSummary {
  const open = disputes.filter((d) => OPEN_STAGES.includes(d.stage));
  return {
    open: open.length,
    inReview: disputes.filter((d) => d.stage === "ai_review").length,
    awaitingEvidence: disputes.filter((d) => d.stage === "awaiting_evidence").length,
    resolved: disputes.filter((d) => d.stage === "resolved").length,
    disputedUsdc: open.reduce((t, d) => t + d.amount, 0),
  };
}
