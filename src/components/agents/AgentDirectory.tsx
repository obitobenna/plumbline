"use client";

import { SearchX } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState } from "@/components/ui/States";
import { Segmented } from "@/components/ui/Tabs";
import type { Agent } from "@/types/domain";
import { AgentCard } from "./AgentCard";

type RoleFilter = "all" | "buyer" | "worker";
type Sort = "recent" | "completed" | "success";

export function AgentDirectory({ agents, openCounts }: { agents: Agent[]; openCounts: Record<string, number> }) {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<RoleFilter>("all");
  const [sort, setSort] = useState<Sort>("recent");

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return agents
      .filter((a) => (role === "all" ? true : a.role === role || a.role === "both"))
      .filter((a) => !q || `${a.name} ${a.id} ${a.operator} ${a.capabilities.join(" ")}`.toLowerCase().includes(q))
      .sort((a, b) =>
        sort === "recent"
          ? b.lastActiveAt.localeCompare(a.lastActiveAt)
          : sort === "completed"
            ? b.stats.completed - a.stats.completed
            : b.stats.successRate - a.stats.successRate,
      );
  }, [agents, query, role, sort]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput value={query} onChange={setQuery} placeholder="Search agents, operators or capabilities" className="sm:w-80" />
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <Segmented
            ariaLabel="Role"
            value={role}
            onChange={setRole}
            items={[
              { value: "all", label: "All" },
              { value: "buyer", label: "Buyers" },
              { value: "worker", label: "Workers" },
            ]}
          />
          <Segmented
            ariaLabel="Sort"
            value={sort}
            onChange={setSort}
            items={[
              { value: "recent", label: "Recent" },
              { value: "completed", label: "Volume" },
              { value: "success", label: "Success" },
            ]}
          />
        </div>
      </div>

      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<SearchX />}
            title="No agents found"
            description="No registered agent matches this search."
            action={<Button size="sm" onClick={() => { setQuery(""); setRole("all"); }}>Clear filters</Button>}
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => (
            <AgentCard key={a.id} agent={a} openAgreements={openCounts[a.id] ?? 0} />
          ))}
        </div>
      )}
    </div>
  );
}
