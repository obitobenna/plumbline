"use client";

import { CalendarRange, FilePlus2, ListFilter, SearchX } from "lucide-react";
import { useMemo, useState } from "react";
import { useWorkspace } from "@/components/shell/WorkspaceProvider";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FilterDropdown } from "@/components/ui/Dropdown";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { useNowMs } from "@/lib/clock";
import { formatUsdc } from "@/lib/format";
import { AGREEMENT_STATUS, AGREEMENT_STATUS_ORDER, FINAL_STATUSES } from "@/lib/status";
import type { Agreement, AgreementStatus } from "@/types/domain";
import { AgreementTable } from "./AgreementTable";

type Group = "all" | "active" | "attention" | "disputed" | "closed";
type CreatedRange = "any" | "7" | "30";

const ATTENTION: AgreementStatus[] = ["awaiting_funding", "submitted", "disputed"];

const GROUPS: Record<Group, (a: Agreement) => boolean> = {
  all: () => true,
  active: (a) => a.status !== "draft" && !FINAL_STATUSES.includes(a.status),
  attention: (a) => ATTENTION.includes(a.status),
  disputed: (a) => a.status === "disputed",
  closed: (a) => FINAL_STATUSES.includes(a.status),
};

export function AgreementsWorkspace({ agreements }: { agreements: Agreement[] }) {
  const { drafts, agents } = useWorkspace();
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<Group>("all");
  const [status, setStatus] = useState<AgreementStatus | "any">("any");
  const [created, setCreated] = useState<CreatedRange>("any");

  const nowMs = useNowMs();
  const all = useMemo(() => [...drafts, ...agreements], [drafts, agreements]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((a) => {
      if (!GROUPS[group](a)) return false;
      if (status !== "any" && a.status !== status) return false;
      if (created !== "any" && nowMs - new Date(a.createdAt).getTime() > Number(created) * 86_400_000) return false;
      if (!q) return true;
      const hay = `${a.id} ${a.title} ${a.description} ${agents[a.buyerId]?.name ?? ""} ${agents[a.workerId]?.name ?? ""}`;
      return hay.toLowerCase().includes(q);
    });
  }, [all, query, group, status, created, agents, nowMs]);

  const total = filtered.reduce((t, a) => t + a.amount, 0);
  const isFiltered = query !== "" || group !== "all" || status !== "any" || created !== "any";

  function reset() {
    setQuery("");
    setGroup("all");
    setStatus("any");
    setCreated("any");
  }

  return (
    <Card>
      <div className="px-3 pt-1 sm:px-4">
        <Tabs
          ariaLabel="Agreement groups"
          value={group}
          onChange={(g) => {
            setGroup(g);
            setStatus("any");
          }}
          items={[
            { value: "all", label: "All", count: all.length },
            { value: "active", label: "Active", count: all.filter(GROUPS.active).length },
            { value: "attention", label: "Needs attention", count: all.filter(GROUPS.attention).length },
            { value: "disputed", label: "Disputed", count: all.filter(GROUPS.disputed).length },
            { value: "closed", label: "Closed", count: all.filter(GROUPS.closed).length },
          ]}
          className="border-b-0"
        />
      </div>

      <div className="flex flex-col gap-2 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:px-5">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by title, ID or agent"
          className="sm:w-72"
        />
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <FilterDropdown
            label="Status"
            icon={<ListFilter aria-hidden />}
            value={status}
            onChange={(v) => {
              setStatus(v);
              if (v !== "any") setGroup("all");
            }}
            options={[
              { value: "any", label: "Any" },
              ...AGREEMENT_STATUS_ORDER.map((s) => ({
                value: s,
                label: AGREEMENT_STATUS[s].label,
                count: all.filter((a) => a.status === s).length,
              })),
            ]}
          />
          <FilterDropdown
            label="Created"
            icon={<CalendarRange aria-hidden />}
            value={created}
            onChange={setCreated}
            align="end"
            options={[
              { value: "any", label: "Any time" },
              { value: "7", label: "Last 7 days" },
              { value: "30", label: "Last 30 days" },
            ]}
          />
        </div>
        <div className="flex items-center justify-between gap-3 sm:ml-auto">
          <p className="num text-xs text-ink-3" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? "agreement" : "agreements"} · {formatUsdc(total)} USDC
          </p>
          {isFiltered && (
            <Button variant="ghost" size="sm" onClick={reset}>
              Clear
            </Button>
          )}
        </div>
      </div>

      <AgreementTable
        rows={filtered}
        showCreated
        caption="Agreements"
        empty={
          <div className="border-t border-line">
            {all.length === 0 ? (
              <EmptyState
                icon={<FilePlus2 />}
                title="No agreements yet"
                description="Create your first agreement: define the task, the USDC reward and the criteria a delivery must meet."
                action={
                  <ButtonLink href="/agreements/new" variant="primary" size="sm">
                    <FilePlus2 /> Create agreement
                  </ButtonLink>
                }
              />
            ) : (
              <EmptyState
                icon={<SearchX />}
                title="No agreements match these filters"
                description="Try a different search term or clear the filters to see every agreement."
                action={
                  <Button variant="secondary" size="sm" onClick={reset}>
                    Clear filters
                  </Button>
                }
              />
            )}
          </div>
        }
      />
    </Card>
  );
}
