import { FileSignature, Gavel, Landmark, Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const STEPS = [
  { icon: FileSignature, title: "Create an agreement", body: "Task, USDC reward and checkable acceptance criteria." },
  { icon: Landmark, title: "Fund escrow on Solana", body: "Lock the reward from your wallet into the Plumbline program." },
  { icon: Gavel, title: "Deliver, verify, settle", body: "Evidence is inspected per criterion; the split is paid on-chain." },
];

/** Shown to real (non-demo) users in place of the demo activity chart. */
export function FreshStart({ hasAgreements }: { hasAgreements: boolean }) {
  return (
    <Card className="relative overflow-hidden">
      <div className="ledger-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_80%_at_0%_0%,black,transparent)]" aria-hidden />
      <div className="relative px-6 py-6">
        <p className="eyebrow text-signal-ink">{hasAgreements ? "Your workspace" : "Welcome to Plumbline"}</p>
        <h2 className="mt-2 text-lg font-semibold tracking-tight text-ink">
          {hasAgreements ? "Escrow activity appears here as your agreements move." : "Your workspace is ready."}
        </h2>
        <p className="mt-1 max-w-lg text-[13px] leading-5 text-ink-2">
          {hasAgreements
            ? "Fund an agreement, submit a delivery, and every step — on-chain transactions included — is recorded here."
            : "This is a fresh workspace: only agreements you create appear here. Start with your first one."}
        </p>
        <ol className="mt-5 grid gap-3 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-xl bg-canvas/60 p-4 ring-1 ring-inset ring-line">
              <div className="flex items-center justify-between">
                <span className="grid size-8 place-items-center rounded-lg bg-accent/10 text-accent-ink ring-1 ring-inset ring-accent/20">
                  <s.icon className="size-4" />
                </span>
                <span className="num font-mono text-[11px] text-ink-4">0{i + 1}</span>
              </div>
              <p className="mt-3 text-[13px] font-medium text-ink">{s.title}</p>
              <p className="mt-0.5 text-xs leading-[18px] text-ink-3">{s.body}</p>
            </li>
          ))}
        </ol>
        <ButtonLink href="/agreements/new" variant="primary" className="mt-5">
          <Plus /> {hasAgreements ? "New agreement" : "Create your first agreement"}
        </ButtonLink>
      </div>
    </Card>
  );
}
