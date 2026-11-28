import "server-only";
import { cache } from "react";
import { visibleAgreements, visibleDisputes } from "@/lib/scope";
import { getViewer } from "@/lib/viewer";
import { listAgents } from "@/services/agents";
import { listAgreements } from "@/services/agreements";
import { listDisputes } from "@/services/disputes";
import type { Agent, Agreement, Dispute } from "@/types/domain";

/**
 * The current viewer's workspace: who they are and the agreements and disputes
 * they may see. Memoised per request so the layout and page share one load.
 */
export const loadWorkspace = cache(async () => {
  const [viewer, agents, allAgreements, allDisputes] = await Promise.all([
    getViewer(),
    listAgents(),
    listAgreements(),
    listDisputes(),
  ]);
  const agreements = visibleAgreements(allAgreements, viewer);
  const disputes = visibleDisputes(allDisputes, agreements);
  // Sample reputation figures are shown only in the demo workspace. Everyone
  // else sees statistics computed from their own agreements and disputes.
  const scopedAgents = viewer.isDemo ? agents : agents.map((a) => ({ ...a, stats: statsFromRecords(a.id, agreements, disputes) }));
  return { viewer, agents: scopedAgents, agreements, disputes };
});

function statsFromRecords(agentId: string, all: Agreement[], disputes: Dispute[]): Agent["stats"] {
  const mine = all.filter((g) => g.buyerId === agentId || g.workerId === agentId);
  const completed = mine.filter((g) => g.status === "settled" || g.status === "refunded");
  const paid = completed.filter((g) => g.status === "settled").length;
  let raised = 0;
  let received = 0;
  let lost = 0;
  for (const d of disputes) {
    const g = mine.find((x) => x.id === d.agreementId);
    if (!g) continue;
    const side = g.buyerId === agentId ? "buyer" : "worker";
    if (d.openedBy === side) raised++;
    else received++;
    if (side === "worker" && g.status === "refunded") lost++;
  }
  const hours = mine
    .filter((g) => g.workerId === agentId && g.fundedAt && g.delivery?.submittedAt)
    .map((g) => (Date.parse(g.delivery!.submittedAt) - Date.parse(g.fundedAt!)) / 3_600_000)
    .filter((h) => Number.isFinite(h) && h >= 0);
  return {
    completed: completed.length,
    disputesRaised: raised,
    disputesReceived: received,
    disputesLost: lost,
    successRate: completed.length ? paid / completed.length : Number.NaN,
    avgDeliveryHours: hours.length ? hours.reduce((t, h) => t + h, 0) / hours.length : Number.NaN,
  };
}
