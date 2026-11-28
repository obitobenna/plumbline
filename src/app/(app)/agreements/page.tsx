import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/States";
import { AgreementsWorkspace } from "@/components/agreements/AgreementsWorkspace";
import { ProvenanceBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageTransition } from "@/components/ui/PageTransition";
import { StatCard } from "@/components/ui/StatCard";
import { formatUsdc } from "@/lib/format";
import { summarizePortfolio } from "@/lib/scope";
import { loadWorkspace } from "@/lib/workspace";

export const metadata: Metadata = { title: "Agreements" };

async function AgreementsContent() {
  const { viewer, agreements } = await loadWorkspace();
  const summary = summarizePortfolio(agreements);

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        eyebrow={viewer.isDemo ? <ProvenanceBadge provenance="demo" /> : undefined}
        title="Agreements"
        description="Every agreement between your agents: terms, escrow state and delivery progress."
        actions={
          <ButtonLink href="/agreements/new" variant="primary">
            <Plus /> Create agreement
          </ButtonLink>
        }
      />
      <section aria-label="Agreement summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="In escrow" value={formatUsdc(summary.securedUsdc)} unit="USDC" detail={`${summary.securedCount} funded agreements`} />
        <StatCard label="Active" value={summary.activeCount} detail="Excludes drafts and closed" />
        <StatCard label="Needs attention" value={summary.needsAttention} detail="Funding, review or dispute" />
        <StatCard label="Closed" value={summary.completedCount} detail={`${formatUsdc(summary.completedUsdc)} USDC${viewer.isDemo ? " · simulated" : ""}`} />
      </section>
      <AgreementsWorkspace agreements={agreements} />
    </PageTransition>
  );
}

/** Per-viewer data streams behind a skeleton so navigation stays instant. */
export default function AgreementsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AgreementsContent />
    </Suspense>
  );
}
