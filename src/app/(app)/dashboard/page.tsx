import { ArrowRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/States";
import Link from "next/link";
import { AgreementTable } from "@/components/agreements/AgreementTable";
import { WelcomeTitle } from "@/components/auth/Auth";
import { ActionCenter } from "@/components/dashboard/ActionCenter";
import { ActivityChart } from "@/components/dashboard/ActivityChart";
import { AgentActivity, DisputeActivity, RecentSettlements } from "@/components/dashboard/DashboardPanels";
import { ProvenanceBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageTransition } from "@/components/ui/PageTransition";
import { StatCard } from "@/components/ui/StatCard";
import { LiveDate } from "@/components/ui/Time";
import { activitySeries } from "@/data/demo/activity";
import { derivePendingActions } from "@/lib/pending";
import { listActivity } from "@/services/activity";
import { formatUsdc } from "@/lib/format";
import { summarizePortfolio, visibleActivity } from "@/lib/scope";
import { loadWorkspace } from "@/lib/workspace";
import { FreshStart } from "@/components/dashboard/FreshStart";

export const metadata: Metadata = { title: "Dashboard" };

async function DashboardContent() {
  const [{ viewer, agents, agreements, disputes }, allActivity] = await Promise.all([loadWorkspace(), listActivity(60)]);
  const summary = summarizePortfolio(agreements);
  const activity = visibleActivity(allActivity, agreements, disputes, viewer).slice(0, 8);
  const pendingActions = derivePendingActions(agreements, disputes);

  const recent = agreements.filter((a) => a.status !== "draft").slice(0, 6);
  const verdicts = disputes.filter((d) => d.stage === "verdict_proposed").length;
  const deliveries = agreements.filter((a) => a.status === "submitted").length;

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        eyebrow={
          <>
            {viewer.isDemo && <ProvenanceBadge provenance="demo" />}
            <LiveDate className="num text-xs text-ink-3" />
          </>
        }
        title={<WelcomeTitle />}
        description={
          <>
            <span className="num text-ink">{formatUsdc(summary.securedUsdc)} USDC</span> is held across{" "}
            {summary.securedCount} agreements. {verdicts} proposed verdict and {deliveries} delivery are waiting on your
            decision.
          </>
        }
        actions={
          <>
            <ButtonLink href="/agreements/new" variant="primary">
              <Plus /> Create agreement
            </ButtonLink>
          </>
        }
      />

      <section aria-label="Financial overview" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          emphasis
          label="USDC secured"
          value={formatUsdc(summary.securedUsdc)}
          unit="USDC"
          detail={`Locked in ${summary.securedCount} ${viewer.isDemo ? "demo " : ""}escrow${summary.securedCount === 1 ? "" : "s"}`}
        />
        <StatCard
          label="Active agreements"
          value={summary.activeCount}
          detail={<span className="text-warning">{summary.needsAttention} need attention</span>}
        />
        <StatCard
          label="Pending disputes"
          value={summary.pendingDisputes}
          detail={`${formatUsdc(summary.disputedUsdc)} USDC under dispute`}
        />
        <StatCard
          label="Completed settlements"
          value={summary.completedCount}
          detail={`${formatUsdc(summary.completedUsdc)} USDC${viewer.isDemo ? " · simulated" : ""}`}
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        {viewer.isDemo ? <ActivityChart data={activitySeries} /> : <FreshStart hasAgreements={agreements.length > 0} />}
        <ActionCenter actions={pendingActions} activity={activity} demo={viewer.isDemo} />
      </div>

      <Card>
        <CardHeader
          title="Recent agreements"
          description="Latest funded and active agreements"
          action={
            <Link href="/agreements" className="inline-flex items-center gap-1 text-xs font-medium text-ink-2 transition-colors hover:text-ink">
              View all <ArrowRight className="size-3.5" />
            </Link>
          }
        />
        <AgreementTable rows={recent} caption="Recent agreements" />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <DisputeActivity disputes={disputes} agreements={agreements} />
        <AgentActivity agents={agents} agreements={agreements} />
        <div className="lg:col-span-2 xl:col-span-1">
          <RecentSettlements agreements={agreements} demo={viewer.isDemo} />
        </div>
      </div>
    </PageTransition>
  );
}

/** Per-viewer data streams behind a skeleton so navigation stays instant. */
export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
