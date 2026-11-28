import { formatUsdc } from "@/lib/format";
import type { Agreement, Dispute, PendingAction } from "@/types/domain";

/**
 * "Needs your action" — derived from the current state of agreements and
 * disputes, so it is always consistent with the rest of the workspace.
 */

const HOUR = 3_600_000;
const plusHours = (iso: string, h: number) => new Date(new Date(iso).getTime() + h * HOUR).toISOString();
const RANK = { high: 0, medium: 1, low: 2 } as const;

export function derivePendingActions(agreements: Agreement[], disputes: Dispute[]): PendingAction[] {
  const items: PendingAction[] = [];

  for (const d of disputes) {
    const objected = (d.objections?.length ?? 0) > 0;
    if (d.stage === "verdict_proposed" && d.verdict && d.settlement.status === "proposed" && !objected) {
      items.push({
        id: `verdict-${d.id}`,
        title: "Review proposed verdict",
        detail: `${d.id} · approve or object within 24h`,
        href: `/disputes/${d.id}`,
        urgency: "high",
        dueAt: plusHours(d.verdict.issuedAt, 24),
      });
    } else if (d.stage === "verdict_proposed" && objected) {
      items.push({
        id: `objected-${d.id}`,
        title: "Objection awaiting re-review",
        detail: `${d.id} · approval is blocked`,
        href: `/disputes/${d.id}`,
        urgency: "low",
      });
    } else if (d.stage === "awaiting_authorization") {
      items.push({
        id: `authorize-${d.id}`,
        title: "Settlement awaiting authorization",
        detail: `${d.id} · escrow program signature required`,
        href: `/disputes/${d.id}`,
        urgency: "medium",
      });
    } else if (d.stage === "awaiting_evidence") {
      items.push({
        id: `evidence-${d.id}`,
        title: "Evidence window open",
        detail: `${d.id} · waiting for the other party`,
        href: `/disputes/${d.id}`,
        urgency: "medium",
        dueAt: plusHours(d.openedAt, 48),
      });
    }
  }

  for (const a of agreements) {
    if (a.status === "submitted" || a.status === "under_review") {
      items.push({
        id: `review-${a.id}`,
        title: "Accept or dispute delivery",
        detail: `${a.id} · ${a.title}`,
        href: `/agreements/${a.id}`,
        urgency: "high",
        dueAt: a.deadline,
      });
    } else if (a.status === "awaiting_funding") {
      items.push({
        id: `fund-${a.id}`,
        title: "Fund escrow",
        detail: `${a.id} · ${formatUsdc(a.amount)} USDC required`,
        href: `/agreements/${a.id}`,
        urgency: "medium",
      });
    }
  }

  return items.sort(
    (x, y) => RANK[x.urgency] - RANK[y.urgency] || (x.dueAt ?? "9999").localeCompare(y.dueAt ?? "9999"),
  );
}
