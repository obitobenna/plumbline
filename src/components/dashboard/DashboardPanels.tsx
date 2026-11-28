import { ArrowRight, CircleCheck, RotateCcw } from "lucide-react";
import Link from "next/link";
import { AgentAvatar } from "@/components/agents/AgentAvatar";
import { StageRail } from "@/components/disputes/StageRail";
import { Amount, Mono } from "@/components/ui/Amount";
import { DisputeStageBadge, ProvenanceBadge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { formatDate } from "@/lib/format";
import { RelativeTime } from "@/components/ui/Time";
import { ESCROWED_STATUSES } from "@/lib/status";
import type { Agent, Agreement, Dispute } from "@/types/domain";

const linkCls = "inline-flex items-center gap-1 text-xs font-medium text-ink-2 transition-colors hover:text-ink";

export function DisputeActivity({ disputes, agreements }: { disputes: Dispute[]; agreements: Agreement[] }) {
  const open = disputes.filter((d) => d.stage !== "resolved");
  return (
    <Card>
      <CardHeader
        title="Dispute activity"
        description={`${open.length} open cases`}
        action={
          <Link href="/disputes" className={linkCls}>
            All disputes <ArrowRight className="size-3.5" />
          </Link>
        }
      />
      <ul className="divide-y divide-line border-t border-line">
        {open.map((d) => {
          const ag = agreements.find((a) => a.id === d.agreementId);
          return (
            <li key={d.id}>
              <Link href={`/disputes/${d.id}`} className="block px-5 py-3.5 transition-colors hover:bg-tint/[0.025]">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-ink">{ag?.title}</p>
                    <p className="mt-0.5 text-xs text-ink-3">
                      <Mono>{d.id}</Mono> · updated <RelativeTime at={d.updatedAt} />
                    </p>
                  </div>
                  <Amount value={d.amount} className="text-[13px] text-ink" />
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <StageRail stage={d.stage} className="flex-1" />
                  <DisputeStageBadge stage={d.stage} />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function AgentActivity({ agents, agreements }: { agents: Agent[]; agreements: Agreement[] }) {
  const rows = agents
    .map((agent) => {
      const mine = agreements.filter((a) => a.buyerId === agent.id || a.workerId === agent.id);
      const live = mine.filter((a) => ESCROWED_STATUSES.includes(a.status));
      return { agent, open: live.length, volume: live.reduce((t, a) => t + a.amount, 0) };
    })
    .sort((a, b) => b.agent.lastActiveAt.localeCompare(a.agent.lastActiveAt))
    .slice(0, 5);
  const maxVol = Math.max(...rows.map((r) => r.volume), 1);

  return (
    <Card>
      <CardHeader
        title="Agent activity"
        description="Most recently active"
        action={
          <Link href="/agents" className={linkCls}>
            Directory <ArrowRight className="size-3.5" />
          </Link>
        }
      />
      <ul className="border-t border-line px-2 py-1.5">
        {rows.map(({ agent, open, volume }) => (
          <li key={agent.id}>
            <Link href={`/agents/${agent.id}`} className="flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-tint/[0.03]">
              <AgentAvatar agent={agent} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] text-ink">{agent.name}</p>
                  <RelativeTime at={agent.lastActiveAt} className="num shrink-0 text-[11px] text-ink-3" />
                </div>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-tint/[0.05]">
                    <div className="h-full rounded-full bg-ink-3" style={{ width: `${(volume / maxVol) * 100}%` }} />
                  </div>
                  <span className="num w-[92px] shrink-0 text-right text-[11px] text-ink-2">
                    {open} open · {volume.toFixed(0)} USDC
                  </span>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function RecentSettlements({ agreements, demo = false }: { agreements: Agreement[]; demo?: boolean }) {
  const rows = agreements
    .filter((a) => a.status === "settled" || a.status === "refunded")
    .sort((a, b) => b.deadline.localeCompare(a.deadline))
    .slice(0, 5);

  return (
    <Card>
      <CardHeader
        title="Recent settlements"
        description={demo ? "No on-chain signatures in demo mode" : "Released or refunded from escrow"}
        action={demo ? <ProvenanceBadge provenance="simulated" /> : undefined}
      />
      <ul className="divide-y divide-line border-t border-line">
        {rows.map((a) => {
          const refunded = a.status === "refunded";
          return (
            <li key={a.id}>
              <Link href={`/agreements/${a.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-tint/[0.025]">
                <span
                  className={
                    refunded
                      ? "grid size-7 place-items-center rounded-md bg-tint/[0.04] text-ink-2 ring-1 ring-inset ring-line"
                      : "grid size-7 place-items-center rounded-md bg-success/10 text-success ring-1 ring-inset ring-success/20"
                  }
                >
                  {refunded ? <RotateCcw className="size-3.5" aria-hidden /> : <CircleCheck className="size-3.5" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] text-ink">{a.title}</p>
                  <p className="text-xs text-ink-3">
                    {refunded ? "Refunded to buyer" : "Released to worker"} · {formatDate(a.deadline)}
                  </p>
                </div>
                <Amount value={a.amount} className="text-[13px] text-ink" unit={false} />
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
