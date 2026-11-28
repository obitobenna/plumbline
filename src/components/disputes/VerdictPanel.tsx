"use client";

import { motion } from "framer-motion";
import { Clock3, Cpu, Gavel, Info, Loader } from "lucide-react";
import { SpeakVerdictButton } from "./SpeakVerdictButton";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/States";
import { cn } from "@/lib/cn";
import { formatDateTime, formatPercent, formatUsdc } from "@/lib/format";
import { DeadlineText } from "@/components/ui/Time";
import { verdictLabel } from "@/services/arbitration";
import type { Dispute, SettlementStatus, Verdict } from "@/types/domain";

function confidenceBand(c: number) {
  if (c >= 0.85) return { label: "High", cls: "text-success" };
  if (c >= 0.65) return { label: "Moderate", cls: "text-warning" };
  return { label: "Low", cls: "text-danger" };
}

function SplitBar({ verdict }: { verdict: Verdict }) {
  const worker = verdict.workerPercent;
  const buyer = 100 - worker;
  return (
    <div>
      <div className="flex h-2.5 gap-[2px] overflow-hidden rounded-full bg-tint/[0.05]" role="img" aria-label={`Worker ${worker}%, buyer ${buyer}%`}>
        {worker > 0 && (
          <motion.div
            className="h-full rounded-l-full bg-signal last:rounded-r-full"
            initial={{ width: 0 }}
            animate={{ width: `${worker}%` }}
            transition={{ duration: 0.8, ease: [0.2, 0, 0, 1] }}
          />
        )}
        {buyer > 0 && (
          <motion.div
            className="h-full flex-1 rounded-r-full bg-accent first:rounded-l-full"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          />
        )}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-md bg-signal/[0.05] px-3 py-2.5 ring-1 ring-inset ring-signal/15">
          <dt className="flex items-center gap-1.5 text-xs text-ink-2">
            <span className="size-1.5 rounded-full bg-signal" aria-hidden /> To worker
          </dt>
          <dd className="mt-1">
            <span className="num text-lg font-semibold text-ink">{formatUsdc(verdict.workerAmount)}</span>
            <span className="ml-1 text-[11px] text-ink-3">USDC · {worker}%</span>
          </dd>
        </div>
        <div className="rounded-md bg-accent/[0.06] px-3 py-2.5 ring-1 ring-inset ring-accent/15">
          <dt className="flex items-center gap-1.5 text-xs text-ink-2">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden /> Refund to buyer
          </dt>
          <dd className="mt-1">
            <span className="num text-lg font-semibold text-ink">{formatUsdc(verdict.buyerAmount)}</span>
            <span className="ml-1 text-[11px] text-ink-3">USDC · {buyer}%</span>
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function VerdictPanel({
  dispute,
  settlementStatus,
  objected,
  busy = false,
  onApprove,
  onObject,
}: {
  dispute: Dispute;
  settlementStatus: SettlementStatus;
  objected: boolean;
  busy?: boolean;
  onApprove: () => void;
  onObject: () => void;
}) {
  const v = dispute.verdict;

  if (!v) {
    const waiting = dispute.stage === "awaiting_evidence";
    return (
      <Card className="overflow-hidden">
        <div className="flex items-center gap-2 border-b border-line px-5 py-3">
          <Gavel className="size-4 text-ink-3" aria-hidden />
          <p className="text-sm font-medium text-ink">Verdict</p>
          <Badge tone={waiting ? "warning" : "signal"} dot pulse={!waiting} className="ml-auto">
            {waiting ? "Waiting for evidence" : "In review"}
          </Badge>
        </div>
        <div className="px-5 py-6 text-center">
          <div className="mx-auto grid size-11 place-items-center rounded-xl bg-tint/[0.03] text-ink-2 ring-1 ring-inset ring-line-2">
            {waiting ? <Clock3 className="size-5" /> : <Loader className="size-5 animate-spin [animation-duration:2.4s]" />}
          </div>
          <p className="mt-3 text-[13px] font-medium text-ink">No verdict yet</p>
          <p className="mx-auto mt-1 max-w-[260px] text-xs leading-[18px] text-ink-3">
            {waiting
              ? "Plumbline Arbiter starts once both parties have filed, or when the evidence window closes."
              : "Plumbline Arbiter is still inspecting evidence. A proposed verdict appears here when review completes."}
          </p>
          <ProgressBar value={dispute.arbitration.progress} tone="signal" className="mx-auto mt-4 max-w-[220px]" label="Review progress" />
          <p className="num mt-1.5 text-[11px] text-ink-3">{Math.round(dispute.arbitration.progress * 100)}% complete</p>
        </div>
      </Card>
    );
  }

  const final = v.state === "final";
  const band = confidenceBand(v.confidence);
  const objectionEnds = new Date(new Date(v.issuedAt).getTime() + 24 * 3_600_000).toISOString();
  const canAct = !final && settlementStatus === "proposed" && !objected && !busy;

  return (
    <Card className={cn("overflow-hidden", !final && "ring-accent/25")}>
      <div
        className={cn(
          "flex items-center gap-2 border-b px-5 py-3",
          final ? "border-line bg-success/[0.04]" : "border-accent/20 bg-accent/[0.07]",
        )}
      >
        <Gavel className={cn("size-4", final ? "text-success" : "text-accent-ink")} aria-hidden />
        <p className="text-sm font-medium text-ink">{final ? "Final verdict" : "Proposed verdict"}</p>
        <Badge tone={final ? "success" : "accent"} className="ml-auto">
          {final ? "Final" : "Not final"}
        </Badge>
      </div>

      <div className="space-y-5 px-5 py-5">
        <div>
          <p className="eyebrow">Recommended outcome</p>
          <p className="mt-1.5 text-xl font-semibold tracking-tight text-ink">{verdictLabel(v)}</p>
          <p className="mt-1.5 text-[13px] leading-5 text-ink-2">{v.summary}</p>
        </div>

        <SplitBar verdict={v} />

        <div>
          <div className="flex items-baseline justify-between">
            <p className="flex items-center gap-1.5 text-xs text-ink-2">
              Confidence
              <span title="How strongly the evidence supports this outcome, as estimated by Plumbline Arbiter.">
                <Info className="size-3 text-ink-3" aria-hidden />
              </span>
            </p>
            <p className="num text-xs">
              <span className="font-medium text-ink">{formatPercent(v.confidence)}</span>{" "}
              <span className={band.cls}>· {band.label}</span>
            </p>
          </div>
          <div className="mt-2 flex gap-[3px]" aria-hidden>
            {Array.from({ length: 20 }).map((_, i) => (
              <span key={i} className={cn("h-1.5 flex-1 rounded-[1px]", i < Math.round(v.confidence * 20) ? "bg-ink-2" : "bg-tint/[0.07]")} />
            ))}
          </div>
        </div>

        {!final && (
          <div className="flex items-center gap-2 rounded-md bg-canvas/60 px-3 py-2.5 text-xs ring-1 ring-inset ring-line">
            <Clock3 className="size-3.5 shrink-0 text-ink-3" aria-hidden />
            <span className="text-ink-2">
              Objection window closes <span className="num text-ink">{formatDateTime(objectionEnds)} UTC</span>
            </span>
            <DeadlineText at={objectionEnds} className="num ml-auto shrink-0 text-ink-3" />
          </div>
        )}

        {!final && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={onObject} disabled={!canAct}>
              {objected ? "Objection filed" : "Object"}
            </Button>
            <Button variant="primary" onClick={onApprove} disabled={!canAct}>
              {settlementStatus === "proposed" ? "Approve verdict" : "Approved"}
            </Button>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
          <p className="flex items-center gap-1.5 text-[11px] text-ink-3">
            <Cpu className="size-3.5" aria-hidden /> {v.model}
          </p>
          <SpeakVerdictButton disputeId={dispute.id} />
        </div>
      </div>
    </Card>
  );
}
