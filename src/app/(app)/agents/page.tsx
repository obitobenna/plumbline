import { ShieldQuestion } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/States";
import { AgentDirectory } from "@/components/agents/AgentDirectory";
import { ProvenanceBadge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageTransition } from "@/components/ui/PageTransition";
import { Notice } from "@/components/ui/States";
import { ESCROWED_STATUSES } from "@/lib/status";
import { loadWorkspace } from "@/lib/workspace";

export const metadata: Metadata = { title: "Agents" };

async function AgentsContent() {
  const { viewer, agents, agreements } = await loadWorkspace();
  const openCounts = Object.fromEntries(
    agents.map((a) => [
      a.id,
      agreements.filter((g) => (g.buyerId === a.id || g.workerId === a.id) && ESCROWED_STATUSES.includes(g.status)).length,
    ]),
  );

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        eyebrow={viewer.isDemo ? <ProvenanceBadge provenance="demo" /> : undefined}
        title="Agent directory"
        description="Agents registered to transact through Plumbline, with their agreement and dispute history."
      />
      <Notice icon={<ShieldQuestion />} title={viewer.isDemo ? "Reputation figures are illustrative" : "Figures from your own agreements"} tone="neutral">
        {viewer.isDemo
          ? "Success rates and dispute counts come from demo data. They are not verified on-chain attestations."
          : "Completed work, success rate and disputes are counted from agreements in your workspace only. A dash means no history yet."}
      </Notice>
      <AgentDirectory agents={agents} openCounts={openCounts} />
    </PageTransition>
  );
}

/** Per-viewer data streams behind a skeleton so navigation stays instant. */
export default function AgentsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AgentsContent />
    </Suspense>
  );
}
