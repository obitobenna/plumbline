"use client";

import {
  ArrowUpRight,
  CircleCheck,
  CircleDashed,
  FileQuestion,
  Landmark,
  ListChecks,
  PackageCheck,
  Scale,
  ScrollText,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AgentAvatar } from "@/components/agents/AgentAvatar";
import { useAgent, useWorkspace } from "@/components/shell/WorkspaceProvider";
import { Amount, Mono } from "@/components/ui/Amount";
import { AgreementStatusBadge, Badge, DisputeStageBadge, ProvenanceBadge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/Dialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, Notice, Spinner } from "@/components/ui/States";
import { formatDate, formatDateTime, formatPercent } from "@/lib/format";
import { DeadlineText } from "@/components/ui/Time";
import { AGREEMENT_STATUS } from "@/lib/status";
import { deleteDraftAction } from "@/app/(app)/agreements/actions";
import { useCurrentUserId } from "@/components/auth/Auth";
import { OpenDisputeDialog } from "@/components/disputes/OpenDisputeDialog";
import { escrowEnabled } from "@/lib/solana/config";
import { DeliveryCard, FundEscrowDialog, OnchainEscrowDetails, SubmitDeliveryDialog, useAcceptDelivery } from "./EscrowFlow";
import { fundEscrow, releaseFunds } from "@/services/escrow";
import type { Agreement, DisputeStage } from "@/types/domain";
import { AgreementLifecycle } from "./Lifecycle";

function PartyRow({ id, role }: { id: string; role: string }) {
  const agent = useAgent(id);
  return (
    <Link href={`/agents/${agent.id}`} className="flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-tint/[0.03]">
      <AgentAvatar agent={agent} size="md" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] text-ink">{agent.name}</span>
        <span className="num block truncate font-mono text-[11px] text-ink-3">{agent.wallet}</span>
      </span>
      <span className="text-xs text-ink-3">{role}</span>
    </Link>
  );
}

type PendingAction = "fund" | "accept" | null;

export function AgreementDetail({
  agreement: initial,
  id,
  dispute,
}: {
  agreement?: Agreement;
  id: string;
  dispute?: { id: string; stage: DisputeStage };
}) {
  const { drafts, removeDraft, dataSource } = useWorkspace();
  const router = useRouter();
  const agreement = initial ?? drafts.find((d) => d.id === id);
  const isLocalDraft = !initial && Boolean(agreement);
  const userId = useCurrentUserId();
  const isDbDraft = initial?.provenance === "live" && initial.status === "draft" && (initial.createdBy ?? null) === userId;
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirm, setConfirm] = useState<PendingAction>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [fundOpen, setFundOpen] = useState(false);
  const [deliverOpen, setDeliverOpen] = useState(false);

  const acceptFlow = useAcceptDelivery(agreement ?? FALLBACK_AGREEMENT);

  if (!agreement) {
    return (
      <Card>
        <EmptyState
          icon={<FileQuestion />}
          title="Agreement not found"
          description={`No agreement with ID ${id} exists in this workspace. Local drafts are only available in the browser that created them.`}
          action={<ButtonLink href="/agreements" variant="secondary" size="sm">Back to agreements</ButtonLink>}
        />
      </Card>
    );
  }


  async function run(action: PendingAction) {
    if (!agreement) return;
    setConfirm(null);
    setBusy(true);
    const r = action === "fund" ? await fundEscrow(agreement.id, agreement.amount) : await releaseFunds(agreement.id);
    setBusy(false);
    setNotice({ title: "No funds were moved", message: r.message });
  }

  const canFund = agreement.status === "draft" || agreement.status === "awaiting_funding";
  const canAccept = agreement.status === "submitted" || agreement.status === "under_review";
  const canDeliver = agreement.status === "funded" || agreement.status === "in_progress";
  const live = dataSource === "supabase" && !isLocalDraft;
  /** Real Solana escrow is possible for database records once the program is configured. */
  const onchainReady = live && escrowEnabled;
  const onchainEscrow = agreement.escrow?.provenance === "onchain";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <>
            <Mono className="text-xs text-ink-2">{agreement.id}</Mono>
            <AgreementStatusBadge status={agreement.status} />
            {isLocalDraft ? <Badge tone="neutral">Local draft</Badge> : <ProvenanceBadge provenance={agreement.provenance} />}
          </>
        }
        title={agreement.title}
        description={agreement.description}
        actions={
          <>
            {(isLocalDraft || isDbDraft) && (
              <Button variant="ghost" onClick={() => setDeleteOpen(true)} disabled={busy}>
                <Trash2 /> Delete draft
              </Button>
            )}
            {dispute && (
              <ButtonLink href={`/disputes/${dispute.id}`} variant="primary">
                <Scale /> Open dispute case
              </ButtonLink>
            )}
            {canAccept && (
              <>
                <Button variant="secondary" onClick={() => setDisputeOpen(true)} disabled={busy}>
                  <Scale /> Open dispute
                </Button>
                <Button
                  variant="primary"
                  onClick={() => (onchainEscrow ? void acceptFlow.accept() : setConfirm("accept"))}
                  disabled={busy || acceptFlow.busy}
                >
                  {busy || acceptFlow.busy ? <Spinner /> : <CircleCheck />} {acceptFlow.busy ? "Releasing on Solana…" : "Accept delivery"}
                </Button>
              </>
            )}
            {canDeliver && live && (
              <Button variant="primary" onClick={() => setDeliverOpen(true)}>
                <PackageCheck /> Submit delivery
              </Button>
            )}
            {canFund && (
              <Button variant="primary" onClick={() => (onchainReady ? setFundOpen(true) : setConfirm("fund"))} disabled={busy}>
                {busy ? <Spinner /> : <Landmark />} Fund escrow
              </Button>
            )}
          </>
        }
      />

      {acceptFlow.error && (
        <Notice
          icon={<CircleDashed />}
          title="Delivery not accepted"
          action={<Button size="sm" variant="ghost" onClick={acceptFlow.clearError}>Dismiss</Button>}
        >
          {acceptFlow.error}
        </Notice>
      )}

      {notice && (
        <Notice
          icon={<CircleDashed />}
          title={notice.title}
          action={<Button size="sm" variant="ghost" onClick={() => setNotice(null)}>Dismiss</Button>}
        >
          {notice.message}
        </Notice>
      )}

      <Card className="px-5 py-4">
        <AgreementLifecycle status={agreement.status} />
        <p className="mt-3 text-xs text-ink-3">{AGREEMENT_STATUS[agreement.status].description}</p>
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {agreement.delivery && <DeliveryCard delivery={agreement.delivery} />}
          <Card>
            <CardHeader title="Task instructions" icon={<ScrollText />} />
            <p className="border-t border-line px-5 py-4 text-sm leading-6 text-ink-2">{agreement.instructions}</p>
            <div className="grid gap-px border-t border-line bg-line sm:grid-cols-2">
              <div className="bg-base px-5 py-4">
                <p className="eyebrow">Deliverables</p>
                <ul className="mt-2 space-y-1.5 text-[13px] text-ink">
                  {agreement.deliverables.map((d) => (
                    <li key={d} className="flex gap-2"><span className="text-ink-4">—</span>{d}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-base px-5 py-4">
                <p className="eyebrow">Evidence required</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {agreement.evidenceRequirements.map((e) => (
                    <Badge key={e}>{e}</Badge>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Acceptance criteria"
              description="A delivery is accepted when every criterion is met. Disputes are judged against this list."
              icon={<ListChecks />}
            />
            <ol className="divide-y divide-line border-t border-line">
              {agreement.criteria.map((c, i) => (
                <li key={c.id} className="flex items-start gap-3.5 px-5 py-3">
                  <span className="num mt-px font-mono text-[11px] leading-5 text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-[13px] leading-5 text-ink">{c.label}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader title="Financial terms" />
            <dl className="divide-y divide-line border-t border-line text-[13px]">
              <div className="flex items-baseline justify-between px-5 py-3">
                <dt className="text-ink-3">Reward</dt>
                <dd><Amount value={agreement.amount} className="text-base font-semibold text-ink" /></dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 px-5 py-3">
                <dt className="text-ink-3">Deadline</dt>
                <dd className="num text-right text-ink">
                  {formatDateTime(agreement.deadline)} UTC
                  {!["settled", "refunded"].includes(agreement.status) && (
                    <DeadlineText at={agreement.deadline} className="block text-xs text-ink-3" />
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between px-5 py-3">
                <dt className="text-ink-3">Partial payment</dt>
                <dd className="text-right text-ink">
                  {agreement.partialPayment.enabled
                    ? `${agreement.partialPayment.method === "pro_rata" ? "Pro-rata" : "Milestones"} · ≥ ${formatPercent(agreement.partialPayment.minimumPercent / 100)}`
                    : "Not allowed"}
                </dd>
              </div>
              <div className="flex items-baseline justify-between px-5 py-3">
                <dt className="text-ink-3">Created</dt>
                <dd className="num text-ink-2">{formatDate(agreement.createdAt, true)}</dd>
              </div>
              <div className="px-5 py-3">
                <dt className="flex items-center justify-between text-ink-3">
                  Escrow account
                  {agreement.escrow && <ProvenanceBadge provenance={agreement.escrow.provenance} />}
                </dt>
                <dd className="mt-1.5">
                  {agreement.escrow?.provenance === "onchain" ? (
                    <OnchainEscrowDetails escrow={agreement.escrow} />
                  ) : agreement.escrow ? (
                    <>
                      <Mono className="text-ink-2">{agreement.escrow.account}</Mono>
                      <p className="mt-1 text-xs text-ink-3">Demo label · not a real Solana account</p>
                    </>
                  ) : (
                    <span className="flex items-center gap-1.5 text-ink-3"><CircleDashed className="size-3.5" /> Not funded</span>
                  )}
                </dd>
              </div>
            </dl>
          </Card>

          <Card>
            <CardHeader title="Parties" />
            <div className="border-t border-line p-2">
              <PartyRow id={agreement.buyerId} role="Buyer" />
              <PartyRow id={agreement.workerId} role="Worker" />
            </div>
          </Card>

          {dispute && (
            <Link href={`/disputes/${dispute.id}`} className="group block">
              <Card className="px-5 py-4 transition-colors group-hover:ring-line-3">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium text-ink">Dispute <Mono>{dispute.id}</Mono></p>
                  <ArrowUpRight className="size-4 text-ink-3 group-hover:text-ink" />
                </div>
                <DisputeStageBadge stage={dispute.stage} className="mt-2.5" />
              </Card>
            </Link>
          )}
        </aside>
      </div>

      {canAccept && <OpenDisputeDialog open={disputeOpen} onClose={() => setDisputeOpen(false)} agreement={agreement} />}
      {canFund && onchainReady && <FundEscrowDialog open={fundOpen} onClose={() => setFundOpen(false)} agreement={agreement} />}
      {canDeliver && live && <SubmitDeliveryDialog open={deliverOpen} onClose={() => setDeliverOpen(false)} agreement={agreement} />}

      <ConfirmationDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        icon={<Trash2 />}
        title="Delete draft agreement"
        description={isDbDraft ? "Removes this draft from the Plumbline database. This cannot be undone." : "Removes this draft from this browser."}
        confirmLabel="Delete draft"
        confirmVariant="danger"
        onConfirm={async () => {
          setDeleteOpen(false);
          if (isLocalDraft) {
            removeDraft(agreement.id);
            router.push("/agreements");
            return;
          }
          setBusy(true);
          const r = await deleteDraftAction(agreement.id);
          setBusy(false);
          if (r.ok) router.push("/agreements");
          else setNotice({ title: "Draft not deleted", message: r.error });
        }}
      />

      <ConfirmationDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={() => run(confirm)}
        icon={confirm === "fund" ? <Landmark /> : <CircleCheck />}
        title={confirm === "fund" ? "Fund escrow" : "Accept delivery"}
        description={
          confirm === "fund"
            ? "Moves the reward from the buyer's wallet into the Plumbline escrow account."
            : "Releases the full escrow to the worker and closes the agreement."
        }
        confirmLabel={confirm === "fund" ? "Attempt funding" : "Attempt release"}
      >
        <div className="rounded-lg bg-canvas/60 px-4 py-3 ring-1 ring-inset ring-line">
          <div className="flex items-baseline justify-between text-[13px]">
            <span className="text-ink-3">{confirm === "fund" ? "Amount to fund" : "Amount to release"}</span>
            <Amount value={agreement.amount} className="text-base font-semibold text-ink" />
          </div>
        </div>
        <Notice icon={<CircleDashed />} title="Escrow program not connected" className="mt-3">
          This will call the escrow service, which returns “not connected” in this build. Nothing is signed or sent.
        </Notice>
      </ConfirmationDialog>
    </div>
  );
}

/** Inert placeholder so hooks can run before the "not found" early return. */
const FALLBACK_AGREEMENT: Agreement = {
  id: "",
  title: "",
  description: "",
  buyerId: "",
  workerId: "",
  amount: 0,
  status: "draft",
  createdAt: "1970-01-01T00:00:00Z",
  deadline: "1970-01-01T00:00:00Z",
  instructions: "",
  deliverables: [],
  criteria: [],
  evidenceRequirements: [],
  partialPayment: { enabled: false, method: "pro_rata", minimumPercent: 0 },
  provenance: "demo",
};
