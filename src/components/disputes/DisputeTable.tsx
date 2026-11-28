"use client";

import { Inbox } from "lucide-react";
import { useMemo, useState } from "react";
import { AgentChip } from "@/components/agents/AgentAvatar";
import { useAgent } from "@/components/shell/WorkspaceProvider";
import { Amount, Mono } from "@/components/ui/Amount";
import { DisputeStageBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { RelativeTime } from "@/components/ui/Time";
import type { Dispute, DisputeStage } from "@/types/domain";
import { StageRail } from "./StageRail";

export interface DisputeRow extends Dispute {
  agreementTitle: string;
  buyerId: string;
  workerId: string;
}

type Filter = "open" | "ai_review" | "awaiting_evidence" | "resolved" | "all";

const MATCH: Record<Filter, (s: DisputeStage) => boolean> = {
  open: (s) => s !== "resolved",
  ai_review: (s) => s === "ai_review",
  awaiting_evidence: (s) => s === "awaiting_evidence",
  resolved: (s) => s === "resolved",
  all: () => true,
};

function Agent({ id }: { id: string }) {
  return <AgentChip agent={useAgent(id)} size="xs" className="max-w-[170px]" />;
}

function MobileCard({ d }: { d: DisputeRow }) {
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-ink">{d.agreementTitle}</p>
          <p className="text-xs text-ink-3">
            <Mono>{d.id}</Mono> · <Mono>{d.agreementId}</Mono>
          </p>
        </div>
        <Amount value={d.amount} className="text-sm font-medium text-ink" />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <StageRail stage={d.stage} className="flex-1" />
        <DisputeStageBadge stage={d.stage} />
      </div>
      <p className="mt-2 text-xs text-ink-3">Updated <RelativeTime at={d.updatedAt} /></p>
    </div>
  );
}

export function DisputeTable({ rows }: { rows: DisputeRow[] }) {
  const [filter, setFilter] = useState<Filter>("open");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (d) =>
        MATCH[filter](d.stage) &&
        (!q || `${d.id} ${d.agreementId} ${d.agreementTitle} ${d.reason}`.toLowerCase().includes(q)),
    );
  }, [rows, filter, query]);

  const count = (f: Filter) => rows.filter((d) => MATCH[f](d.stage)).length;

  const columns: Column<DisputeRow>[] = [
    {
      key: "case",
      header: "Case",
      cell: (d) => (
        <div className="min-w-0 max-w-[260px]">
          <p className="truncate font-medium text-ink">{d.agreementTitle}</p>
          <p className="text-xs text-ink-3">
            <Mono>{d.id}</Mono> · <Mono>{d.agreementId}</Mono>
          </p>
        </div>
      ),
    },
    { key: "buyer", header: "Buyer", cell: (d) => <Agent id={d.buyerId} /> },
    { key: "worker", header: "Worker", cell: (d) => <Agent id={d.workerId} />, hideBelowXl: true },
    { key: "amount", header: "Disputed", align: "right", cell: (d) => <Amount value={d.amount} className="font-medium text-ink" /> },
    {
      key: "stage",
      header: "Current stage",
      cell: (d) => (
        <div className="w-[176px]">
          <DisputeStageBadge stage={d.stage} />
          <StageRail stage={d.stage} className="mt-2" />
        </div>
      ),
    },
    {
      key: "updated",
      header: "Last updated",
      cell: (d) => <RelativeTime at={d.updatedAt} className="num whitespace-nowrap text-ink-2" />,
    },
  ];

  return (
    <Card>
      <div className="flex flex-col gap-2 px-3 pt-1 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <Tabs
          ariaLabel="Dispute filters"
          value={filter}
          onChange={setFilter}
          className="border-b-0"
          items={[
            { value: "open", label: "Open", count: count("open") },
            { value: "ai_review", label: "AI review", count: count("ai_review") },
            { value: "awaiting_evidence", label: "Awaiting evidence", count: count("awaiting_evidence") },
            { value: "resolved", label: "Resolved", count: count("resolved") },
            { value: "all", label: "All", count: count("all") },
          ]}
        />
        <SearchInput value={query} onChange={setQuery} placeholder="Search cases" className="mb-3 px-1 sm:mb-0 sm:w-56 sm:px-0" />
      </div>
      <DataTable
        rows={filtered}
        columns={columns}
        getKey={(d) => d.id}
        getHref={(d) => `/disputes/${d.id}`}
        mobileCard={(d) => <MobileCard d={d} />}
        caption="Disputes"
        empty={
          <div className="border-t border-line">
            <EmptyState icon={<Inbox />} title="No cases here" description="No disputes match this filter. Disputes appear when a party contests a delivery." />
          </div>
        }
      />
    </Card>
  );
}
