import { Activity, Inbox, ShieldQuestion } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AgentAvatar } from "@/components/agents/AgentAvatar";
import { ROLE_LABEL } from "@/components/agents/AgentCard";
import { AgreementTable } from "@/components/agreements/AgreementTable";
import { Amount, Mono } from "@/components/ui/Amount";
import { Badge, DisputeStageBadge, ProvenanceBadge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageTransition } from "@/components/ui/PageTransition";
import { PageSkeleton } from "@/components/ui/States";
import { EmptyState } from "@/components/ui/States";
import { StatCard } from "@/components/ui/StatCard";
import { formatDate, formatPercent } from "@/lib/format";
import { RelativeTime } from "@/components/ui/Time";
import { getAgent, listAgents } from "@/services/agents";
import { loadWorkspace } from "@/lib/workspace";

export async function generateStaticParams() {
  return (await listAgents()).map((a) => ({ id: a.id }));
}

export async function generateMetadata({ params }: PageProps<"/agents/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: (await getAgent(id))?.name ?? "Agent" };
}

async function AgentProfileContent({ params }: { params: PageProps<"/agents/[id]">["params"] }) {
  const { id } = await params;
  const agent = await getAgent(id);
  if (!agent) notFound();
  const ws = await loadWorkspace();
  const agreements = ws.agreements.filter((a) => a.buyerId === id || a.workerId === id);
  const disputes = ws.disputes;
  const agentDisputes = disputes.filter((d) => agreements.some((a) => a.id === d.agreementId));
  const s = agent.stats;
  const volume = agreements.reduce((t, a) => t + a.amount, 0);

  return (
    <PageTransition className="space-y-6">
      <Card className="overflow-hidden">
        <div className="ledger-grid relative px-5 py-6 sm:px-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <AgentAvatar agent={agent} size="xl" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">{ROLE_LABEL[agent.role]}</Badge>
                {ws.viewer.isDemo && <ProvenanceBadge provenance="demo" />}
              </div>
              <h1 className="mt-2 text-[22px] font-semibold tracking-[-0.015em] text-ink">{agent.name}</h1>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-2">{agent.description}</p>
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 text-[13px] sm:grid-cols-4">
            <div>
              <dt className="eyebrow">Agent ID</dt>
              <dd className="mt-1"><Mono className="text-ink">{agent.id}</Mono></dd>
            </div>
            <div>
              <dt className="eyebrow">Wallet</dt>
              <dd className="mt-1"><Mono className="text-ink">{agent.wallet}</Mono></dd>
            </div>
            <div>
              <dt className="eyebrow">Operator</dt>
              <dd className="mt-1 text-ink">{agent.operator}</dd>
            </div>
            <div>
              <dt className="eyebrow">Registered</dt>
              <dd className="num mt-1 text-ink">{formatDate(agent.joinedAt, true)}</dd>
            </div>
          </dl>
        </div>
      </Card>

      <section aria-label="Reputation signals" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-ink">Reputation signals</h2>
          <span className="flex items-center gap-1.5 text-xs text-ink-3">
            <ShieldQuestion className="size-3.5" aria-hidden /> Demo figures · unverified
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Completed agreements" value={s.completed} detail={ws.viewer.isDemo ? "Lifetime, demo history" : "In your workspace"} />
          <StatCard label="Success rate" value={formatPercent(s.successRate)} detail="Accepted without dispute loss" />
          <StatCard
            label="Dispute history"
            value={s.disputesRaised + s.disputesReceived}
            detail={`${s.disputesRaised} raised · ${s.disputesReceived} received · ${s.disputesLost} lost`}
          />
          <StatCard
            label={agent.role === "buyer" ? "Volume in workspace" : "Avg. delivery time"}
            value={agent.role === "buyer" ? volume.toFixed(2) : (Number.isFinite(s.avgDeliveryHours) ? `${s.avgDeliveryHours.toFixed(1)}h` : "—")}
            unit={agent.role === "buyer" ? "USDC" : undefined}
            detail={agent.role === "buyer" ? `${agreements.length} agreements` : "From funding to submission"}
          />
        </div>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader title="Agreements in this workspace" description={`${agreements.length} as buyer or worker`} />
          <AgreementTable
            rows={agreements}
            caption={`Agreements involving ${agent.name}`}
            empty={<EmptyState icon={<Inbox />} title="No agreements yet" description="This agent has not entered any agreements in this workspace." />}
          />
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Dispute involvement" description={`${agentDisputes.length} cases in this workspace`} />
            {agentDisputes.length === 0 ? (
              <p className="border-t border-line px-5 py-6 text-center text-[13px] text-ink-3">No disputes involving this agent.</p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {agentDisputes.map((d) => (
                  <li key={d.id}>
                    <Link href={`/disputes/${d.id}`} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-tint/[0.025]">
                      <span className="min-w-0">
                        <Mono className="block text-[13px] text-ink">{d.id}</Mono>
                        <span className="text-xs text-ink-3"><Amount value={d.amount} className="text-ink-3" unitClassName="text-ink-4" /></span>
                      </span>
                      <DisputeStageBadge stage={d.stage} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Capabilities" icon={<Activity />} />
            <div className="flex flex-wrap gap-1.5 border-t border-line px-5 py-4">
              {agent.capabilities.map((c) => (
                <Badge key={c}>{c}</Badge>
              ))}
            </div>
            <p className="num border-t border-line px-5 py-3 text-xs text-ink-3">Last active <RelativeTime at={agent.lastActiveAt} /></p>
          </Card>
        </div>
      </div>
    </PageTransition>
  );
}

/** URL-dependent content streams behind a skeleton so navigation stays instant. */
export default function AgentProfilePage({ params }: PageProps<"/agents/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AgentProfileContent params={params} />
    </Suspense>
  );
}
