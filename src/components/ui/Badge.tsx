import { Database, FlaskConical, Link2, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import {
  AGREEMENT_STATUS,
  DISPUTE_STAGE,
  SETTLEMENT_STATUS,
  VERIFICATION_STATUS,
  type Tone,
} from "@/lib/status";
import { TONE_BADGE, TONE_DOT } from "@/lib/tone";
import type {
  AgreementStatus,
  DisputeStage,
  Provenance,
  SettlementStatus,
  VerificationStatus,
} from "@/types/domain";

export function Badge({
  tone = "neutral",
  children,
  dot = false,
  pulse = false,
  className,
  title,
}: {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
  pulse?: boolean;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-[5px] px-2 text-xs font-medium ring-1 ring-inset [&_svg]:size-3",
        TONE_BADGE[tone],
        className,
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", TONE_DOT[tone], pulse && "animate-pulse-dot")} aria-hidden />}
      {children}
    </span>
  );
}

export function AgreementStatusBadge({ status, className }: { status: AgreementStatus; className?: string }) {
  const meta = AGREEMENT_STATUS[status];
  return (
    <Badge tone={meta.tone} dot pulse={status === "in_progress"} title={meta.description} className={className}>
      {meta.label}
    </Badge>
  );
}

export function DisputeStageBadge({ stage, className }: { stage: DisputeStage; className?: string }) {
  const meta = DISPUTE_STAGE[stage];
  return (
    <Badge tone={meta.tone} dot pulse={stage === "ai_review"} title={meta.description} className={className}>
      {meta.label}
    </Badge>
  );
}

export function SettlementStatusBadge({ status, className }: { status: SettlementStatus; className?: string }) {
  const meta = SETTLEMENT_STATUS[status];
  return (
    <Badge tone={meta.tone} dot title={meta.description} className={className}>
      {meta.label}
    </Badge>
  );
}

export function VerificationBadge({ status, className }: { status: VerificationStatus; className?: string }) {
  const meta = VERIFICATION_STATUS[status];
  return (
    <Badge tone={meta.tone} dot title={meta.description} className={className}>
      {meta.label}
    </Badge>
  );
}

const PROVENANCE: Record<Provenance, { label: string; tone: Tone; icon: ReactNode; title: string }> = {
  demo: {
    label: "Demo data",
    tone: "warning",
    icon: <FlaskConical aria-hidden />,
    title: "Illustrative data. Not connected to a live backend.",
  },
  simulated: {
    label: "Simulated",
    tone: "warning",
    icon: <Sparkles aria-hidden />,
    title: "Produced by a simulated workflow. No real transaction or inspection occurred.",
  },
  live: {
    label: "Live record",
    tone: "info",
    icon: <Database aria-hidden />,
    title: "Stored in the Plumbline database. Not backed by an on-chain transaction.",
  },
  onchain: {
    label: "On-chain",
    tone: "success",
    icon: <Link2 aria-hidden />,
    title: "Backed by a verified Solana transaction.",
  },
};

export function ProvenanceBadge({ provenance, className }: { provenance: Provenance; className?: string }) {
  const meta = PROVENANCE[provenance];
  return (
    <Badge tone={meta.tone} title={meta.title} className={cn("bg-transparent", className)}>
      {meta.icon}
      {meta.label}
    </Badge>
  );
}
