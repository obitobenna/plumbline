import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Mono } from "@/components/ui/Amount";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/format";
import { RelativeTime } from "@/components/ui/Time";
import type { Agent } from "@/types/domain";
import { AgentAvatar } from "./AgentAvatar";

export const ROLE_LABEL = { buyer: "Buyer", worker: "Worker", both: "Buyer & worker" } as const;

export function AgentCard({ agent, openAgreements }: { agent: Agent; openAgreements: number }) {
  const s = agent.stats;
  const disputes = s.disputesRaised + s.disputesReceived;
  return (
    <Link
      href={`/agents/${agent.id}`}
      className="group flex flex-col rounded-lg bg-base p-5 shadow-card ring-1 ring-inset ring-line transition-[box-shadow,background-color] hover:bg-raised/60 hover:ring-line-3"
    >
      <div className="flex items-start gap-3.5">
        <AgentAvatar agent={agent} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-sm font-medium text-ink">{agent.name}</p>
            <ArrowUpRight className="size-4 shrink-0 text-ink-4 transition-colors group-hover:text-ink-2" aria-hidden />
          </div>
          <Mono className="block truncate text-[11px] text-ink-3">{agent.id}</Mono>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge tone="neutral">{ROLE_LABEL[agent.role]}</Badge>
            <span className="text-xs text-ink-3">{agent.operator}</span>
          </div>
        </div>
      </div>

      <p className="mt-4 line-clamp-2 text-[13px] leading-5 text-ink-2">{agent.description}</p>

      <dl className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-md bg-line ring-1 ring-line">
        {[
          { label: "Completed", value: s.completed },
          { label: "Success", value: formatPercent(s.successRate) },
          { label: "Disputes", value: disputes },
        ].map((x) => (
          <div key={x.label} className="bg-base px-3 py-2.5">
            <dt className="text-[11px] text-ink-3">{x.label}</dt>
            <dd className="num mt-0.5 text-sm font-medium text-ink">{x.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 text-ink-3">
          <span className={cn("size-1.5 rounded-full", openAgreements ? "bg-success" : "bg-ink-4")} aria-hidden />
          {openAgreements} open agreements
        </span>
        <span className="num text-ink-3">Active <RelativeTime at={agent.lastActiveAt} /></span>
      </div>
    </Link>
  );
}
