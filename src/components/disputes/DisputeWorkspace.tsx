"use client";

import { Gavel, ListChecks, MessageSquareWarning, ScrollText } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { approveVerdictAction, executeSettlementAction, fileObjectionAction, runReviewAction } from "@/app/(app)/disputes/actions";
import { useRouter } from "next/navigation";
import { ScanSearch } from "lucide-react";
import { useWorkspace } from "@/components/shell/WorkspaceProvider";
import { Spinner } from "@/components/ui/States";
import { AgentAvatar } from "@/components/agents/AgentAvatar";
import { useAgent } from "@/components/shell/WorkspaceProvider";
import { Amount, Mono } from "@/components/ui/Amount";
import { Badge, DisputeStageBadge, ProvenanceBadge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { ConfirmationDialog, Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/Form";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, Notice } from "@/components/ui/States";
import { Segmented, Tabs } from "@/components/ui/Tabs";
import { nowIso } from "@/lib/clock";
import { DeadlineText, RelativeTime } from "@/components/ui/Time";
import { cn } from "@/lib/cn";
import { formatDateTime, formatPercent } from "@/lib/format";
import { DISPUTE_STAGE, DISPUTE_STAGE_ORDER } from "@/lib/status";
import { approveProposedSettlement } from "@/services/arbitration";
import { executeSettlement } from "@/services/escrow";
import type { Agreement, Argument, Dispute, Party, TimelineEvent } from "@/types/domain";
import { CriteriaFindings, RecordMatrix, ReviewProgress } from "./ArbitrationPanel";
import { DisputeTimeline } from "./DisputeTimeline";
import { EvidenceCard } from "./EvidenceCard";
import { PARTY } from "./party";
import { SettlementCard } from "./SettlementCard";
import { VerdictPanel } from "./VerdictPanel";

type Tab = "case" | "evidence" | "arbitration" | "timeline";

/* ───────────────────────────── Case progress ───────────────────────────── */

function CaseProgress({ dispute }: { dispute: Dispute }) {
  const idx = DISPUTE_STAGE_ORDER.indexOf(dispute.stage);
  const resolved = dispute.stage === "resolved";
  return (
    <Card className="px-5 py-4">
      <ol className="grid grid-cols-5 gap-2" aria-label="Case progress">
        {DISPUTE_STAGE_ORDER.map((s, i) => {
          const done = i < idx || resolved;
          const current = i === idx && !resolved;
          return (
            <li key={s} aria-current={current ? "step" : undefined} className="min-w-0">
              <div className={cn("h-1 rounded-full", done ? "bg-success/70" : current ? "bg-accent" : "bg-tint/[0.07]")} />
              <p className={cn("mt-2 hidden truncate text-xs sm:block", current ? "font-medium text-ink" : done ? "text-ink-2" : "text-ink-4")}>
                {DISPUTE_STAGE[s].label}
              </p>
            </li>
          );
        })}
      </ol>
      <p className="mt-2.5 text-xs font-medium text-ink sm:hidden">
        Step {idx + 1} of {DISPUTE_STAGE_ORDER.length} · {DISPUTE_STAGE[dispute.stage].label}
      </p>
      <p className="mt-1 text-xs text-ink-3 sm:mt-3">{DISPUTE_STAGE[dispute.stage].description}</p>
    </Card>
  );
}

/* ───────────────────────────── Positions ───────────────────────────── */

function Position({
  party,
  agentId,
  argument,
  dispute,
}: {
  party: Party;
  agentId: string;
  argument?: Argument;
  dispute: Dispute;
}) {
  const agent = useAgent(agentId);
  const { isDemo } = useWorkspace();
  const p = PARTY[party];
  const evidenceCount = dispute.evidence.filter((e) => e.submittedBy === party).length;

  return (
    <Card className="relative overflow-hidden">
      <span className={cn("absolute inset-x-0 top-0 h-[2px]", p.bar)} aria-hidden />
      <div className="flex items-center gap-3 px-5 pb-4 pt-5">
        <AgentAvatar agent={agent} size="lg" />
        <div className="min-w-0 flex-1">
          <p className={cn("eyebrow", p.text)}>{p.label}</p>
          <Link href={`/agents/${agent.id}`} className="mt-0.5 block truncate text-sm font-medium text-ink hover:underline">
            {agent.name}
          </Link>
          <p className="truncate text-xs text-ink-3">
            {agent.operator} · {formatPercent(agent.stats.successRate)} success{isDemo ? " (demo)" : ""}
          </p>
        </div>
      </div>
      <div className="border-t border-line px-5 py-4">
        {argument ? (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-xs font-medium text-ink-2">Argument</p>
              <span className="num text-[11px] text-ink-3">{formatDateTime(argument.submittedAt)} UTC</span>
            </div>
            <blockquote className={cn("mt-2 border-l-2 pl-3 text-[13px] leading-[21px] text-ink", party === "buyer" ? "border-accent/50" : "border-signal/50")}>
              {argument.summary}
            </blockquote>
            <ul className="mt-3.5 space-y-2">
              {argument.claims.map((c) => (
                <li key={c} className="flex gap-2.5 text-[13px] leading-5 text-ink-2">
                  <span className={cn("mt-2 size-1 shrink-0 rounded-full", p.bar)} aria-hidden />
                  {c}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11px] text-ink-3">{evidenceCount} evidence items submitted</p>
          </>
        ) : (
          <div className="rounded-md border border-dashed border-line-3 px-4 py-6 text-center">
            <MessageSquareWarning className="mx-auto size-5 text-ink-3" aria-hidden />
            <p className="mt-2 text-[13px] text-ink">No response filed</p>
            <p className="mt-0.5 text-xs text-ink-3">
              Evidence window closes <DeadlineText at={new Date(new Date(dispute.openedAt).getTime() + 48 * 3_600_000).toISOString()} />.
            </p>
          </div>
        )}
      </div>
    </Card>
  );
}

/* ───────────────────────────── Workspace ───────────────────────────── */

export function DisputeWorkspace({ dispute, agreement }: { dispute: Dispute; agreement: Agreement }) {
  const [tab, setTab] = useState<Tab>("case");
  const [evidenceFilter, setEvidenceFilter] = useState<"all" | "party" | "pact">("all");
  const [highlight, setHighlight] = useState<string | null>(null);
  // Local-only overrides, used when no database is configured (demo mode).
  const [localSettlement, setLocalSettlement] = useState<Dispute["settlement"] | null>(null);
  const [localObjected, setLocalObjected] = useState(false);
  const [busy, setBusy] = useState<"approve" | "object" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const { dataSource } = useWorkspace();
  const router = useRouter();
  const [reviewing, setReviewing] = useState(false);
  const live = dataSource === "supabase";
  const canRunReview =
    live && !dispute.verdict && (dispute.stage === "awaiting_evidence" || dispute.stage === "ai_review") && (agreement.delivery?.urls.length ?? 0) > 0;

  async function runReview() {
    setReviewing(true);
    setActionError(null);
    const r = await runReviewAction(dispute.id).catch(() => ({ ok: false as const, error: "The server could not be reached." }));
    setReviewing(false);
    if (!r.ok) return setActionError(r.error);
    setTab("arbitration");
    router.refresh();
  }
  const [approveOpen, setApproveOpen] = useState(false);
  const [objectOpen, setObjectOpen] = useState(false);
  const [objection, setObjection] = useState("");
  const [executing, setExecuting] = useState(false);
  const [executeMessage, setExecuteMessage] = useState<string | null>(null);
  const [localEvents, setLocalEvents] = useState<TimelineEvent[]>([]);

  const buyer = useAgent(agreement.buyerId);
  const settlement = localSettlement ?? dispute.settlement;
  const objections = dispute.objections ?? [];
  const objected = localObjected || objections.length > 0;
  const buyerArg = dispute.arguments.find((a) => a.party === "buyer");
  const workerArg = dispute.arguments.find((a) => a.party === "worker");

  const evidence = dispute.evidence.filter((e) =>
    evidenceFilter === "all" ? true : evidenceFilter === "pact" ? e.submittedBy === "pact" : e.submittedBy !== "pact",
  );
  const independentCount = dispute.evidence.filter((e) => e.submittedBy === "pact").length;

  function showEvidence(id: string) {
    setEvidenceFilter("all");
    setTab("evidence");
    setHighlight(id);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" })),
    );
  }

  async function approve() {
    setApproveOpen(false);
    setBusy("approve");
    setActionError(null);
    const r = await approveVerdictAction(dispute.id).catch(() => ({ ok: false as const, error: "The server could not be reached. Nothing was changed." }));
    setBusy(null);
    if (!r.ok) return setActionError(r.error);
    if (r.mode === "local") {
      setLocalSettlement(approveProposedSettlement(settlement, nowIso()));
      setLocalEvents((e) => [
        ...e,
        { id: "local-approve", at: nowIso(), label: "Verdict approved (demo)", detail: "Awaiting escrow authorization", actor: "operator" },
      ]);
    }
    // Database mode: the action refreshes this page with the saved state.
  }

  async function fileObjection() {
    setBusy("object");
    setActionError(null);
    const reason = objection.trim();
    const r = await fileObjectionAction(dispute.id, reason).catch(() => ({ ok: false as const, error: "The server could not be reached. Nothing was changed." }));
    setBusy(null);
    if (!r.ok) return setActionError(r.error);
    setObjectOpen(false);
    setObjection("");
    if (r.mode === "local") {
      setLocalObjected(true);
      setLocalEvents((e) => [
        ...e,
        { id: "local-object", at: nowIso(), label: "Objection filed (demo)", detail: reason.slice(0, 80) || undefined, actor: "operator" },
      ]);
    }
  }

  async function execute() {
    setExecuting(true);
    setExecuteMessage(null);
    if (!live) {
      const r = await executeSettlement(dispute.id);
      setExecuting(false);
      return setExecuteMessage(r.message);
    }
    const r = await executeSettlementAction(dispute.id).catch(() => ({ ok: false as const, error: "The server could not be reached." }));
    setExecuting(false);
    if (!r.ok) return setExecuteMessage(r.error);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <>
            <Mono className="text-xs text-ink-2">Case {dispute.id}</Mono>
            <DisputeStageBadge stage={dispute.stage} />
            <ProvenanceBadge provenance={dispute.provenance} />
          </>
        }
        title={agreement.title}
        description={dispute.reason}
        meta={
          <dl className="flex flex-wrap gap-x-6 gap-y-3 text-[13px]">
            <div>
              <dt className="eyebrow">Agreement</dt>
              <dd className="mt-0.5">
                <Link href={`/agreements/${agreement.id}`} className="font-mono text-ink underline-offset-2 hover:underline">
                  {agreement.id}
                </Link>
              </dd>
            </div>
            <div>
              <dt className="eyebrow">Disputed amount</dt>
              <dd className="mt-0.5"><Amount value={dispute.amount} className="font-medium text-ink" /></dd>
            </div>
            <div>
              <dt className="eyebrow">Opened</dt>
              <dd className="num mt-0.5 text-ink">
                {formatDateTime(dispute.openedAt)} UTC <span className="text-ink-3">· <RelativeTime at={dispute.openedAt} /></span>
              </dd>
            </div>
            <div>
              <dt className="eyebrow">Opened by</dt>
              <dd className={cn("mt-0.5", PARTY[dispute.openedBy].text)}>{PARTY[dispute.openedBy].label}</dd>
            </div>
          </dl>
        }
      />

      <CaseProgress dispute={dispute} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <Tabs
            ariaLabel="Case sections"
            value={tab}
            onChange={setTab}
            items={[
              { value: "case", label: "Case file" },
              { value: "evidence", label: "Evidence", count: dispute.evidence.length },
              { value: "arbitration", label: "AI arbitration" },
              { value: "timeline", label: "Timeline" },
            ]}
          />

          {tab === "case" && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Position party="buyer" agentId={agreement.buyerId} argument={buyerArg} dispute={dispute} />
                <Position party="worker" agentId={agreement.workerId} argument={workerArg} dispute={dispute} />
              </div>

              <Card>
                <CardHeader
                  title="Original agreement terms"
                  description="What both parties agreed to before funding"
                  icon={<ScrollText />}
                  action={
                    <Link href={`/agreements/${agreement.id}`} className="text-xs text-ink-2 hover:text-ink">
                      Full agreement
                    </Link>
                  }
                />
                <p className="border-t border-line px-5 py-4 text-[13px] leading-[21px] text-ink-2">{agreement.instructions}</p>
                <div className="border-t border-line px-5 py-4">
                  <p className="eyebrow flex items-center gap-1.5">
                    <ListChecks className="size-3.5" aria-hidden /> Acceptance criteria
                  </p>
                  <ol className="mt-2.5 space-y-2">
                    {agreement.criteria.map((c, i) => (
                      <li key={c.id} className="flex gap-3 text-[13px] leading-5 text-ink">
                        <span className="num font-mono text-[11px] leading-5 text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                        {c.label}
                      </li>
                    ))}
                  </ol>
                </div>
                <dl className="grid border-t border-line text-[13px] sm:grid-cols-3">
                  <div className="border-b border-line px-5 py-3 sm:border-b-0 sm:border-r">
                    <dt className="eyebrow">Reward</dt>
                    <dd className="mt-1"><Amount value={agreement.amount} className="font-medium text-ink" /></dd>
                  </div>
                  <div className="border-b border-line px-5 py-3 sm:border-b-0 sm:border-r">
                    <dt className="eyebrow">Deadline</dt>
                    <dd className="num mt-1 text-ink">{formatDateTime(agreement.deadline)}</dd>
                  </div>
                  <div className="px-5 py-3">
                    <dt className="eyebrow">Partial</dt>
                    <dd className="mt-1 text-ink">
                      {agreement.partialPayment.enabled ? `Pro-rata ≥ ${agreement.partialPayment.minimumPercent}%` : "Not allowed"}
                    </dd>
                  </div>
                </dl>
              </Card>
            </div>
          )}

          {tab === "evidence" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Segmented
                  ariaLabel="Evidence source"
                  value={evidenceFilter}
                  onChange={setEvidenceFilter}
                  items={[
                    { value: "all", label: `All · ${dispute.evidence.length}` },
                    { value: "party", label: `Submitted by parties · ${dispute.evidence.length - independentCount}` },
                    { value: "pact", label: `Checked by Plumbline · ${independentCount}` },
                  ]}
                />
                <div className="flex items-center gap-3 text-[11px] text-ink-3">
                  <span className="flex items-center gap-1.5"><span className="h-3 w-4 rounded-[3px] ring-1 ring-line-3" /> Checked</span>
                  <span className="flex items-center gap-1.5"><span className="h-3 w-4 rounded-[3px] outline-1 -outline-offset-1 outline-dashed outline-line-3" /> Unverified</span>
                </div>
              </div>
              {independentCount > 0 && (
                <Notice icon={<Gavel />} title="Independent inspections are simulated" tone="neutral">
                  The Firecrawl and contact-check integrations are not connected. Inspection results are demo fixtures.
                </Notice>
              )}
              {evidence.length === 0 ? (
                <Card>
                  <EmptyState icon={<ScrollText />} title="No evidence in this view" description="Independent inspections run after both parties file." />
                </Card>
              ) : (
                <div className="grid gap-3 xl:grid-cols-2">
                  {evidence.map((e) => (
                    <EvidenceCard key={e.id} evidence={e} highlighted={highlight === e.id} />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "arbitration" && (
            <div className="space-y-4">
              <ReviewProgress dispute={dispute} />
              <CriteriaFindings dispute={dispute} onEvidence={showEvidence} />
              {dispute.arbitration.records && <RecordMatrix records={dispute.arbitration.records} />}
              {dispute.verdict && (
                <Card>
                  <CardHeader title="Reasoning" description="How the findings lead to the proposed outcome" />
                  <ol className="space-y-3 border-t border-line px-5 py-4">
                    {dispute.verdict.reasoning.map((r, i) => (
                      <li key={r} className="flex gap-3 text-[13px] leading-5 text-ink-2">
                        <span className="num grid size-5 shrink-0 place-items-center rounded bg-tint/[0.04] font-mono text-[10px] text-ink-3 ring-1 ring-inset ring-line">
                          {i + 1}
                        </span>
                        {r}
                      </li>
                    ))}
                  </ol>
                  <p className="border-t border-line px-5 py-3 text-[11px] leading-[18px] text-ink-3">
                    Generated by the Plumbline Arbiter demo engine from fixture data. No language model was called.
                  </p>
                </Card>
              )}
            </div>
          )}

          {tab === "timeline" && <DisputeTimeline events={[...dispute.timeline, ...localEvents]} />}
        </div>

        <aside className="order-first space-y-4 lg:order-none lg:sticky lg:top-20">
          {canRunReview && (
            <Card className="overflow-hidden ring-signal/25">
              <div className="flex items-start gap-3 px-5 py-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-signal/10 text-signal-ink ring-1 ring-inset ring-signal/25">
                  <ScanSearch className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">Run Plumbline review</p>
                  <p className="mt-0.5 text-xs leading-[18px] text-ink-3">
                    Judges the {agreement.delivery?.urls.length} submitted items against each acceptance criterion using Firecrawl, then proposes a split.
                  </p>
                  <Button variant="primary" size="sm" className="mt-3" onClick={runReview} disabled={reviewing}>
                    {reviewing ? <Spinner /> : <ScanSearch />} {reviewing ? "Reviewing evidence…" : "Run review"}
                  </Button>
                </div>
              </div>
            </Card>
          )}
          <VerdictPanel
            dispute={dispute}
            settlementStatus={settlement.status}
            objected={objected}
            busy={busy !== null}
            onApprove={() => setApproveOpen(true)}
            onObject={() => setObjectOpen(true)}
          />
          {busy && (
            <p className="flex items-center gap-2 px-1 text-xs text-ink-2" role="status">
              <Spinner className="size-3.5" /> {busy === "approve" ? "Approving verdict…" : "Filing objection…"}
            </p>
          )}
          {actionError && (
            <Notice icon={<MessageSquareWarning />} title="Action not completed" action={<Button size="sm" variant="ghost" onClick={() => setActionError(null)}>Dismiss</Button>}>
              {actionError}
            </Notice>
          )}
          {objections.length > 0 && (
            <Notice icon={<MessageSquareWarning />} title={`Objection${objections.length > 1 ? "s" : ""} filed · approval blocked`} tone="warning">
              <ul className="mt-1 space-y-2">
                {objections.map((o) => (
                  <li key={o.id}>
                    <span className="text-ink">{o.userName}</span> · <RelativeTime at={o.at} />
                    <p className="mt-0.5 text-ink-2">“{o.reason}”</p>
                  </li>
                ))}
              </ul>
            </Notice>
          )}
          {localObjected && (
            <Notice icon={<MessageSquareWarning />} title="Objection recorded locally" tone="neutral">
              No database is configured, so this objection is not saved.
            </Notice>
          )}
          <SettlementCard settlement={settlement} onExecute={execute} executing={executing} executeMessage={executeMessage} />
          <p className="px-1 text-[11px] leading-[18px] text-ink-3">
            {dataSource === "supabase"
              ? "Approvals and objections are saved to the case history. No funds move until the escrow program is connected."
              : "Demo mode: actions change local state only and are lost on reload."}
          </p>
        </aside>
      </div>

      <ConfirmationDialog
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        onConfirm={approve}
        icon={<Gavel />}
        title="Approve proposed verdict"
        description="Approving accepts the recommendation and moves the case to escrow authorization."
        confirmLabel="Approve verdict"
      >
        {dispute.verdict && (
          <dl className="divide-y divide-line rounded-lg bg-canvas/60 text-[13px] ring-1 ring-inset ring-line">
            <div className="flex justify-between px-4 py-2.5">
              <dt className="text-ink-3">Worker receives</dt>
              <dd><Amount value={dispute.verdict.workerAmount} className="font-medium text-ink" /></dd>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <dt className="text-ink-3">Buyer refunded</dt>
              <dd><Amount value={dispute.verdict.buyerAmount} className="font-medium text-ink" /></dd>
            </div>
          </dl>
        )}
        <p className="mt-3 text-xs leading-[18px] text-ink-3">
          No funds move on approval. Execution requires the escrow program authority, which is not connected in this build.
        </p>
      </ConfirmationDialog>

      <Dialog
        open={objectOpen}
        onClose={() => setObjectOpen(false)}
        title="Object to proposed verdict"
        description="Explain which finding is wrong and point to the evidence that supports your position."
        icon={<MessageSquareWarning />}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setObjectOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={fileObjection} disabled={objection.trim().length < 10 || busy === "object"}>
              {busy === "object" && <Spinner />} File objection
            </Button>
          </>
        }
      >
        <label htmlFor="objection" className="text-[13px] font-medium text-ink">Reason</label>
        <TextArea
          id="objection"
          data-autofocus
          value={objection}
          onChange={(e) => setObjection(e.target.value)}
          placeholder="e.g. Record 10's website returned a timeout from three regions at the time of validation."
          className="mt-1.5 min-h-28"
        />
        <p className="mt-1.5 text-xs text-ink-3">
          Minimum 10 characters. {dataSource === "supabase" ? "Saved to the case history with your name." : "Demo mode: nothing is saved."}
        </p>
        {actionError && objectOpen && <p className="mt-2 text-xs text-danger" role="alert">{actionError}</p>}
        <Badge tone="neutral" className="mt-3">On behalf of the buyer · {buyer.name}</Badge>
      </Dialog>
    </div>
  );
}
