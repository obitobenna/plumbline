import { Suspense, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { AppShell } from "@/components/shell/AppShell";
import type { SearchEntry } from "@/components/shell/CommandSearch";
import { PageSkeleton, Skeleton } from "@/components/ui/States";
import { getDataSource } from "@/lib/supabase/server";
import { summarizeDisputes, summarizePortfolio } from "@/lib/scope";
import { loadWorkspace } from "@/lib/workspace";

/**
 * Workspace layout. Its data comes from the database, so it streams behind a
 * shell-shaped skeleton instead of blocking navigation.
 */
export default function WorkspaceLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <WorkspaceShell>{children}</WorkspaceShell>
    </Suspense>
  );
}

async function WorkspaceShell({ children }: { children: ReactNode }) {
  const { viewer, agents, agreements, disputes } = await loadWorkspace();
  const portfolio = summarizePortfolio(agreements);
  const disputeSummary = summarizeDisputes(disputes);

  const agentName = (id: string) => agents.find((a) => a.id === id)?.name ?? id;

  const searchEntries: SearchEntry[] = [
    ...agreements.map((a) => ({
      kind: "agreement" as const,
      id: a.id,
      title: a.title,
      subtitle: `${a.id} · ${agentName(a.buyerId)} → ${agentName(a.workerId)}`,
      href: `/agreements/${a.id}`,
    })),
    ...disputes.map((d) => ({
      kind: "dispute" as const,
      id: d.id,
      title: agreements.find((a) => a.id === d.agreementId)?.title ?? d.agreementId,
      subtitle: `${d.id} · ${d.agreementId}`,
      href: `/disputes/${d.id}`,
    })),
    ...agents.map((a) => ({
      kind: "agent" as const,
      id: a.id,
      title: a.name,
      subtitle: `${a.id} · ${a.operator}`,
      href: `/agents/${a.id}`,
    })),
  ];

  return (
    <AppShell
      agents={agents}
      dataSource={getDataSource()}
      isDemo={viewer.isDemo}
      searchEntries={searchEntries}
      counts={{ attention: portfolio.needsAttention, disputes: disputeSummary.open }}
    >
      {children}
    </AppShell>
  );
}

/** Same geometry as the app shell, so nothing jumps when data arrives. */
function WorkspaceSkeleton() {
  return (
    <div className="flex min-h-dvh">
      <aside className="hidden w-[248px] shrink-0 flex-col border-r border-line bg-base/60 lg:flex">
        <div className="flex h-14 items-center gap-2 border-b border-line px-4">
          <LogoMark />
          <span className="text-[16px] font-semibold tracking-[-0.02em] text-ink">Plumbline</span>
        </div>
        <div className="space-y-2 p-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="h-14 border-b border-line" />
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          <PageSkeleton />
        </main>
      </div>
    </div>
  );
}
