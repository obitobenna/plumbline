"use client";

import { motion } from "framer-motion";
import { Check, CircleDashed, Cpu, Minus, X } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/States";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import type { CriterionOutcome, Dispute, RecordCheck } from "@/types/domain";

const OUTCOME: Record<CriterionOutcome, { label: string; tone: "success" | "warning" | "danger"; icon: typeof Check }> = {
  met: { label: "Met", tone: "success", icon: Check },
  partial: { label: "Partially met", tone: "warning", icon: Minus },
  not_met: { label: "Not met", tone: "danger", icon: X },
};

export function ReviewProgress({ dispute }: { dispute: Dispute }) {
  const { steps, progress } = dispute.arbitration;
  const active = steps.find((s) => s.state === "active");
  return (
    <Card>
      <CardHeader
        title="Review progress"
        description={active ? `Now: ${active.label.toLowerCase()}` : progress === 1 ? "Review complete" : "Queued"}
        icon={<Cpu />}
        action={<span className="num text-sm font-medium text-ink">{Math.round(progress * 100)}%</span>}
      />
      <div className="px-5">
        <ProgressBar value={progress} tone={progress === 1 ? "success" : "signal"} label="Arbitration progress" />
      </div>
      <ol className="mt-4 border-t border-line px-5 py-4">
        {steps.map((s, i) => (
          <li key={s.id} className="relative flex gap-3 pb-4 last:pb-0">
            {i < steps.length - 1 && (
              <span className={cn("absolute left-[9px] top-6 bottom-0 w-px", s.state === "complete" ? "bg-success/30" : "bg-line")} aria-hidden />
            )}
            <span
              className={cn(
                "relative mt-0.5 grid size-[19px] shrink-0 place-items-center rounded-full ring-1 ring-inset",
                s.state === "complete" && "bg-success/15 text-success ring-success/30",
                s.state === "active" && "bg-signal/10 text-signal ring-signal/40",
                s.state === "queued" && "text-ink-4 ring-line-2",
              )}
            >
              {s.state === "complete" ? (
                <Check className="size-3" aria-hidden />
              ) : s.state === "active" ? (
                <motion.span
                  className="size-1.5 rounded-full bg-signal"
                  animate={{ opacity: [1, 0.3, 1] }}
                  transition={{ duration: 1.6, repeat: Infinity }}
                />
              ) : (
                <CircleDashed className="size-3" aria-hidden />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className={cn("text-[13px]", s.state === "queued" ? "text-ink-3" : "font-medium text-ink")}>{s.label}</p>
                {s.at && <span className="num shrink-0 text-[11px] text-ink-3">{formatDateTime(s.at)}</span>}
              </div>
              <p className="mt-0.5 text-xs text-ink-3">{s.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function CriteriaFindings({ dispute, onEvidence }: { dispute: Dispute; onEvidence: (id: string) => void }) {
  const { findings } = dispute.arbitration;
  return (
    <Card>
      <CardHeader
        title="Criteria evaluation"
        description="Each acceptance criterion evaluated against the evidence"
        action={<Badge tone="neutral">{findings.length} evaluated</Badge>}
      />
      {findings.length === 0 ? (
        <p className="border-t border-line px-5 py-8 text-center text-[13px] text-ink-3">
          Criteria are evaluated after the evidence window closes.
        </p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {findings.map((f) => {
            const o = OUTCOME[f.outcome];
            return (
              <li key={f.criterionId} className="px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-[13px] font-medium text-ink">{f.label}</p>
                  <div className="flex items-center gap-2">
                    <span className="num font-mono text-xs text-ink-2">{f.measure}</span>
                    <Badge tone={o.tone}>
                      <o.icon aria-hidden /> {o.label}
                    </Badge>
                  </div>
                </div>
                <p className="mt-1.5 text-[13px] leading-5 text-ink-2">{f.reasoning}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-ink-3">Evidence</span>
                  {f.evidenceIds.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onEvidence(id)}
                      className="num rounded px-1.5 py-0.5 font-mono text-[11px] text-ink-2 ring-1 ring-inset ring-line-2 transition-colors hover:bg-tint/[0.05] hover:text-ink"
                    >
                      {id}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function Cell({ v }: { v: "pass" | "fail" }) {
  return v === "pass" ? (
    <span className="inline-grid size-5 place-items-center rounded bg-success/10 text-success" aria-label="Pass">
      <Check className="size-3" />
    </span>
  ) : (
    <span className="inline-grid size-5 place-items-center rounded bg-danger/12 text-danger" aria-label="Fail">
      <X className="size-3" />
    </span>
  );
}

/** Record-level matrix: where the buyer and independent inspection agree or differ. */
export function RecordMatrix({ records }: { records: RecordCheck[] }) {
  const pass = records.filter((r) => r.website === "pass" && r.contact === "pass" && r.category === "pass").length;
  const buyerAccepted = records.filter((r) => r.buyerMarked === "accepted").length;

  return (
    <Card>
      <CardHeader
        title="Record-level inspection"
        description="Independent checks compared with the buyer's validation"
        action={<Badge tone="warning">Simulated inspection</Badge>}
      />
      <div className="grid grid-cols-3 border-y border-line text-center">
        {[
          { label: "Worker claims", value: `${records.length} / ${records.length}`, cls: "text-signal-ink" },
          { label: "Buyer accepts", value: `${buyerAccepted} / ${records.length}`, cls: "text-accent-ink" },
          { label: "Plumbline finds valid", value: `${pass} / ${records.length}`, cls: "text-ink" },
        ].map((s) => (
          <div key={s.label} className="border-r border-line px-2 py-3 last:border-r-0">
            <p className={cn("num text-lg font-semibold", s.cls)}>{s.value}</p>
            <p className="text-[11px] text-ink-3">{s.label}</p>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-[13px]">
          <caption className="sr-only">Record-level inspection results</caption>
          <thead>
            <tr className="text-xs text-ink-3">
              <th scope="col" className="h-9 pl-5 text-left font-medium">Record</th>
              <th scope="col" className="text-center font-medium">Website</th>
              <th scope="col" className="text-center font-medium">Contact</th>
              <th scope="col" className="text-center font-medium">Category</th>
              <th scope="col" className="text-center font-medium">Buyer</th>
              <th scope="col" className="pr-5 text-right font-medium">Plumbline result</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => {
              const valid = r.website === "pass" && r.contact === "pass" && r.category === "pass";
              const conflict = valid !== (r.buyerMarked === "accepted");
              return (
                <tr key={r.index} className={cn("border-t border-line", conflict && "bg-warning/[0.05]")}>
                  <td className="py-2.5 pl-5">
                    <span className="flex items-center gap-2.5">
                      <span className="num w-5 font-mono text-[11px] text-ink-3">{String(r.index).padStart(2, "0")}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-ink">{r.supplier}</span>
                        {r.note && <span className={cn("block text-[11px]", conflict ? "text-warning" : "text-ink-3")}>{r.note}</span>}
                      </span>
                    </span>
                  </td>
                  <td className="text-center"><Cell v={r.website} /></td>
                  <td className="text-center"><Cell v={r.contact} /></td>
                  <td className="text-center"><Cell v={r.category} /></td>
                  <td className="text-center">
                    <span className={cn("text-xs", r.buyerMarked === "accepted" ? "text-ink-2" : "text-ink-3 line-through decoration-ink-4")}>
                      {r.buyerMarked === "accepted" ? "Accepted" : "Rejected"}
                    </span>
                  </td>
                  <td className="pr-5 text-right">
                    <Badge tone={valid ? "success" : "danger"}>{valid ? "Valid" : "Invalid"}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
