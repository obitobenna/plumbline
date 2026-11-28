import type {
  Agreement,
  ArbitrationStep,
  CriterionFinding,
  Delivery,
  Dispute,
  Evidence,
  Verdict,
} from "@/types/domain";
import { computeSplit } from "./index";

/**
 * Plumbline Arbiter — turns independent inspections into a verdict.
 *
 * Every submitted URL is one delivered item. An item counts only if Firecrawl
 * judged it to meet every acceptance criterion. The worker's share is the
 * fraction of passing items, constrained by the agreement's payment rule:
 *   partial payment on  → pro-rata, but 0 below the agreed minimum
 *   partial payment off → all or nothing
 */

export interface ReviewOutput {
  evidence: Omit<Evidence, "id">[];
  findings: CriterionFinding[];
  steps: ArbitrationStep[];
  verdict: Verdict;
}

export function reviewDelivery(agreement: Agreement, delivery: Delivery, now: string): ReviewOutput {
  const items = delivery.inspections;
  const judged = items.filter((i) => i.status === "pass" || i.status === "fail");
  const passing = items.filter((i) => i.status === "pass").length;
  const total = Math.max(items.length, 1);
  const passRate = passing / total;

  const findings: CriterionFinding[] = agreement.criteria.map((c, idx) => {
    const met = judged.filter((i) => i.criteria?.[idx]?.met).length;
    const failing = items.filter((i) => !i.criteria?.[idx]?.met);
    const outcome = met === total ? "met" : met === 0 ? "not_met" : "partial";
    const reasons = failing
      .slice(0, 3)
      .map((i) => `${new URL(i.url).hostname}: ${i.criteria?.[idx]?.reason ?? i.summary ?? "not inspected"}`);
    return {
      criterionId: c.id,
      label: c.label,
      outcome,
      measure: `${met} / ${total}`,
      reasoning:
        outcome === "met"
          ? `Every submitted item satisfies this criterion on independent inspection.`
          : `${total - met} of ${total} items do not satisfy it. ${reasons.join(" · ")}`,
      evidenceIds: [],
    };
  });

  const pp = agreement.partialPayment;
  let workerPercent: number;
  let rule: string;
  if (!pp.enabled) {
    workerPercent = passing === total && items.length > 0 ? 100 : 0;
    rule = `${agreement.id} does not allow partial payment, so the delivery is paid in full only if every item passes.`;
  } else {
    const pct = Math.floor(passRate * 100);
    workerPercent = pct >= pp.minimumPercent ? pct : 0;
    rule =
      pct >= pp.minimumPercent
        ? `${agreement.id} allows pro-rata payment above a ${pp.minimumPercent}% floor. ${passing} / ${total} = ${pct}% clears the floor.`
        : `${agreement.id} pays pro-rata only above ${pp.minimumPercent}%. ${pct}% is below it, so the buyer is refunded in full.`;
  }

  const split = computeSplit(agreement.amount, workerPercent);
  const errored = items.filter((i) => i.status === "error" || i.status === "skipped").length;
  const confidence = Math.max(0.5, Math.min(0.95, 0.9 - (errored / total) * 0.4));

  const evidence: Omit<Evidence, "id">[] = items.map((i) => {
    const met = i.criteria?.filter((c) => c.met).length ?? 0;
    return {
      title: i.title || new URL(i.url).hostname,
      type: "web_page",
      submittedBy: "worker",
      source: i.url,
      submittedAt: delivery.submittedAt,
      verification: i.status === "pass" ? "inspected" : i.status === "fail" ? "discrepancy" : "pending",
      inspectedBy: i.inspectedBy,
      inspectionResult: i.summary ?? (i.status === "pass" ? "All criteria met." : "Did not meet every criterion."),
      extracted: [
        ...(i.httpStatus !== undefined ? [{ label: "HTTP status", value: String(i.httpStatus) }] : []),
        { label: "Criteria met", value: `${met} / ${agreement.criteria.length}` },
        ...(i.contentHash ? [{ label: "Content hash", value: `sha256:${i.contentHash.slice(0, 16)}…` }] : []),
      ],
    };
  });

  const outcome = workerPercent === 100 ? "release" : workerPercent === 0 ? "refund" : "partial";
  const verdict: Verdict = {
    outcome,
    workerPercent,
    workerAmount: split.worker,
    buyerAmount: split.buyer,
    confidence: Math.round(confidence * 100) / 100,
    summary:
      outcome === "release"
        ? `All ${total} delivered items satisfy every acceptance criterion. The full escrow goes to the worker.`
        : outcome === "refund"
          ? `${passing} of ${total} items satisfy every criterion. Under the agreement's payment rule, the buyer is refunded in full.`
          : `${passing} of ${total} items satisfy every criterion. Under the pro-rata rule, ${workerPercent}% goes to the worker and ${100 - workerPercent}% is refunded.`,
    reasoning: [
      `${items.length} item${items.length === 1 ? "" : "s"} submitted; each was fetched and judged independently by Firecrawl.`,
      ...findings.filter((f) => f.outcome !== "met").map((f) => `“${f.label}” — ${f.measure} items pass.`),
      ...(errored ? [`${errored} item${errored === 1 ? "" : "s"} could not be inspected and count as not delivered.`] : []),
      rule,
    ],
    state: "proposed",
    model: "Plumbline Arbiter · Firecrawl evidence",
    issuedAt: now,
    provenance: "live",
  };

  const steps: ArbitrationStep[] = [
    { id: "s1", label: "Case intake", detail: "Agreement terms and escrow state loaded", state: "complete", at: now },
    { id: "s2", label: "Evidence ingestion", detail: `${items.length} submitted URLs`, state: "complete", at: now },
    { id: "s3", label: "Independent inspection", detail: "Each page fetched and judged by Firecrawl", state: "complete", at: now },
    { id: "s4", label: "Criteria evaluation", detail: `${agreement.criteria.length} criteria × ${items.length} items`, state: "complete", at: now },
    { id: "s5", label: "Settlement computation", detail: pp.enabled ? "Pro-rata rule from agreement applied" : "All-or-nothing rule applied", state: "complete", at: now },
    { id: "s6", label: "Verdict proposed", detail: "Open for party objections for 24h", state: "complete", at: now },
  ];

  return { evidence, findings, steps, verdict };
}

export function canReview(dispute: Dispute, agreement: Agreement) {
  return (dispute.stage === "awaiting_evidence" || dispute.stage === "ai_review") && (agreement.delivery?.urls.length ?? 0) > 0;
}
