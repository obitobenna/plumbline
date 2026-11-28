"use client";

import { ArrowRight } from "lucide-react";
import { AgentAvatar, AgentChip } from "@/components/agents/AgentAvatar";
import { useAgent } from "@/components/shell/WorkspaceProvider";
import { Amount, Mono } from "@/components/ui/Amount";
import { AgreementStatusBadge } from "@/components/ui/Badge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { cn } from "@/lib/cn";
import { describeDeadline, formatDate } from "@/lib/format";
import { useNow } from "@/lib/clock";
import { FINAL_STATUSES } from "@/lib/status";
import type { Agreement } from "@/types/domain";

function AgentCell({ id }: { id: string }) {
  const agent = useAgent(id);
  return <AgentChip agent={agent} size="xs" className="max-w-[190px]" />;
}

const DEADLINE_BOUND = ["draft", "awaiting_funding", "funded", "in_progress", "submitted"];

export function DeadlineCell({ agreement }: { agreement: Agreement }) {
  const now = useNow();
  const d = describeDeadline(agreement.deadline, now);
  const live = DEADLINE_BOUND.includes(agreement.status);
  return (
    <div className="num whitespace-nowrap">
      <span className="text-ink">{formatDate(agreement.deadline)}</span>
      {FINAL_STATUSES.includes(agreement.status) ? (
        <span className="block text-xs text-ink-3">Closed</span>
      ) : live ? (
        <span className={cn("block text-xs", d.overdue ? "text-danger" : d.soon ? "text-warning" : "text-ink-3")}>{d.label}</span>
      ) : (
        <span className="block text-xs text-ink-3">Delivery received</span>
      )}
    </div>
  );
}

function MobileCard({ a }: { a: Agreement }) {
  const buyer = useAgent(a.buyerId);
  const worker = useAgent(a.workerId);
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-ink">{a.title}</p>
          <Mono className="text-xs text-ink-3">{a.id}</Mono>
        </div>
        <Amount value={a.amount} className="text-sm font-medium text-ink" />
      </div>
      <div className="mt-2.5 flex items-center gap-1.5 text-xs text-ink-2">
        <AgentAvatar agent={buyer} size="xs" />
        <span className="truncate">{buyer.name.replace(" Agent", "")}</span>
        <ArrowRight className="size-3 shrink-0 text-ink-4" aria-hidden />
        <AgentAvatar agent={worker} size="xs" />
        <span className="truncate">{worker.name.replace(" Agent", "")}</span>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <AgreementStatusBadge status={a.status} />
        <span className="num text-xs text-ink-3">Due {formatDate(a.deadline)}</span>
      </div>
    </div>
  );
}

export function AgreementTable({
  rows,
  showCreated = false,
  empty,
  caption = "Agreements",
}: {
  rows: Agreement[];
  showCreated?: boolean;
  empty?: React.ReactNode;
  caption?: string;
}) {
  const columns: Column<Agreement>[] = [
    {
      key: "agreement",
      header: "Agreement",
      cell: (a) => (
        <div className="min-w-0 max-w-[280px]">
          <p className="truncate font-medium text-ink">{a.title}</p>
          <Mono className="text-xs text-ink-3">{a.id}</Mono>
        </div>
      ),
    },
    { key: "buyer", header: "Buyer", cell: (a) => <AgentCell id={a.buyerId} /> },
    { key: "worker", header: "Worker", cell: (a) => <AgentCell id={a.workerId} />, hideBelowXl: !showCreated },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (a) => <Amount value={a.amount} className="font-medium text-ink" />,
    },
    { key: "status", header: "Status", cell: (a) => <AgreementStatusBadge status={a.status} /> },
    ...(showCreated
      ? [
          {
            key: "created",
            header: "Created",
            hideBelowXl: true,
            cell: (a: Agreement) => <span className="num whitespace-nowrap text-ink-2">{formatDate(a.createdAt)}</span>,
          },
        ]
      : []),
    { key: "deadline", header: "Deadline", cell: (a) => <DeadlineCell agreement={a} /> },
  ];

  return (
    <DataTable
      rows={rows}
      columns={columns}
      getKey={(a) => a.id}
      getHref={(a) => `/agreements/${a.id}`}
      mobileCard={(a) => <MobileCard a={a} />}
      empty={empty}
      caption={caption}
    />
  );
}
