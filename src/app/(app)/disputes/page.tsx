import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/States";
import { DisputeProcess } from "@/components/disputes/DisputeProcess";
import { DisputeTable, type DisputeRow } from "@/components/disputes/DisputeTable";
import { ProvenanceBadge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageTransition } from "@/components/ui/PageTransition";
import { StatCard } from "@/components/ui/StatCard";
import { formatUsdc } from "@/lib/format";
import { summarizeDisputes } from "@/lib/scope";
import { loadWorkspace } from "@/lib/workspace";

export const metadata: Metadata = { title: "Disputes" };

async function DisputesContent() {
  const { viewer, disputes, agreements } = await loadWorkspace();
  const summary = summarizeDisputes(disputes);

  const rows: DisputeRow[] = disputes.map((d) => {
    const ag = agreements.find((a) => a.id === d.agreementId);
    return {
      ...d,
      agreementTitle: ag?.title ?? d.agreementId,
      buyerId: ag?.buyerId ?? "",
      workerId: ag?.workerId ?? "",
    };
  });

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        eyebrow={viewer.isDemo ? <ProvenanceBadge provenance="demo" /> : undefined}
        title="Dispute center"
        description="Contested deliveries, the evidence behind them, and Plumbline Arbiter's proposed outcomes."
      />

      <section aria-label="Dispute summary" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard emphasis label="Disputed value" value={formatUsdc(summary.disputedUsdc)} unit="USDC" detail="Locked across open cases" className="col-span-2 lg:col-span-1" />
        <StatCard label="Open disputes" value={summary.open} detail="Not yet settled" />
        <StatCard label="Under AI review" value={summary.inReview} detail="Being evaluated now" />
        <StatCard label="Awaiting evidence" value={summary.awaitingEvidence} detail="Evidence window open" />
        <StatCard label="Resolved" value={summary.resolved} detail={viewer.isDemo ? "Settled · simulated" : "Settled from escrow"} />
      </section>

      <DisputeTable rows={rows} />
      <DisputeProcess />
    </PageTransition>
  );
}

/** Per-viewer data streams behind a skeleton so navigation stays instant. */
export default function DisputesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DisputesContent />
    </Suspense>
  );
}
