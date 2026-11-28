import { Database, FileText, Globe, MessagesSquare, ScanSearch, ScrollText, ShieldQuestion } from "lucide-react";
import { Mono } from "@/components/ui/Amount";
import { VerificationBadge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import type { Evidence } from "@/types/domain";
import { PARTY } from "./party";

const TYPE = {
  dataset: { icon: Database, label: "Dataset" },
  report: { icon: FileText, label: "Report" },
  web_page: { icon: Globe, label: "Web inspection" },
  log: { icon: ScrollText, label: "Log" },
  message: { icon: MessagesSquare, label: "Messages" },
};

/**
 * Evidence item. Visual treatment differs by provenance:
 * - Plumbline inspections carry a solid header strip.
 * - Party submissions that were never checked carry a dashed outline.
 */
export function EvidenceCard({ evidence, highlighted = false }: { evidence: Evidence; highlighted?: boolean }) {
  const t = TYPE[evidence.type];
  const party = PARTY[evidence.submittedBy];
  const independent = evidence.submittedBy === "pact";
  const unchecked = evidence.verification === "submitted";

  return (
    <article
      id={evidence.id}
      className={cn(
        "scroll-mt-24 overflow-hidden rounded-lg bg-base ring-1 ring-inset transition-shadow",
        unchecked ? "ring-0 outline-1 -outline-offset-1 outline-dashed outline-line-3" : "ring-line",
        evidence.verification === "discrepancy" && "ring-danger/25",
        highlighted && "shadow-[0_0_0_2px_rgb(139_92_246/0.5)]",
      )}
    >
      {independent && (
        <div className="flex items-center gap-2 border-b border-line bg-tint/[0.025] px-4 py-1.5 text-[11px] font-medium text-ink-2">
          <ScanSearch className="size-3.5" aria-hidden />
          Independent inspection by Plumbline
        </div>
      )}
      <div className="p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-tint/[0.03] text-ink-2 ring-1 ring-inset ring-line">
            <t.icon className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
              <h4 className="truncate text-[13px] font-medium text-ink">{evidence.title}</h4>
              <VerificationBadge status={evidence.verification} />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-3">
              <span className="inline-flex items-center gap-1.5">
                <span className={cn("size-1.5 rounded-full", party.bar)} aria-hidden />
                <span className={party.text}>{party.label}</span>
              </span>
              <span>·</span>
              <span>{t.label}</span>
              <span>·</span>
              <span className="num">{formatDateTime(evidence.submittedAt)} UTC</span>
              {evidence.sizeLabel && (
                <>
                  <span>·</span>
                  <span className="num">{evidence.sizeLabel}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <dl className="mt-3.5 grid gap-3 text-xs sm:grid-cols-[110px_1fr]">
          <dt className="text-ink-3">Source</dt>
          <dd className="text-ink-2">{evidence.source}</dd>
          <dt className="text-ink-3">Inspection</dt>
          <dd className="leading-[18px] text-ink">
            {evidence.inspectionResult}
            {evidence.inspectedBy && <span className="mt-0.5 block text-ink-3">{evidence.inspectedBy}</span>}
          </dd>
        </dl>

        {evidence.extracted && evidence.extracted.length > 0 && (
          <div className="mt-3.5 rounded-md bg-canvas/60 ring-1 ring-inset ring-line">
            <p className="eyebrow border-b border-line px-3 py-1.5">Extracted</p>
            <dl className="divide-y divide-line">
              {evidence.extracted.map((x) => (
                <div key={x.label} className="flex items-baseline justify-between gap-4 px-3 py-1.5 text-xs">
                  <dt className="text-ink-3">{x.label}</dt>
                  <dd className="num text-right font-mono text-[11.5px] text-ink">{x.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <p className="mt-3 flex items-center justify-between text-[11px] text-ink-4">
          <Mono>{evidence.id}</Mono>
          {unchecked && (
            <span className="inline-flex items-center gap-1 text-ink-3">
              <ShieldQuestion className="size-3" aria-hidden /> Not independently verified
            </span>
          )}
        </p>
      </div>
    </article>
  );
}
