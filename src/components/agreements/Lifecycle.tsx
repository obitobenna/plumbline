import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import type { AgreementStatus } from "@/types/domain";

const STEPS = ["Drafted", "Funded", "In progress", "Delivered", "Settled"];

const INDEX: Record<AgreementStatus, number> = {
  draft: 0,
  awaiting_funding: 0,
  funded: 1,
  in_progress: 2,
  submitted: 3,
  under_review: 3,
  disputed: 3,
  settled: 4,
  refunded: 4,
};

/** Five-stage agreement lifecycle with the current stage annotated. */
export function AgreementLifecycle({ status }: { status: AgreementStatus }) {
  const current = INDEX[status];
  const labels = [...STEPS];
  if (status === "awaiting_funding") labels[0] = "Awaiting funding";
  if (status === "refunded") labels[4] = "Refunded";
  if (status === "disputed") labels[3] = "Disputed";
  if (status === "under_review") labels[3] = "Under review";
  const terminal = status === "settled" || status === "refunded";

  const currentLabel = labels[current];
  return (
    <>
    <ol className="grid grid-cols-5 gap-1.5" aria-label="Agreement lifecycle">
      {labels.map((label, i) => {
        const done = i < current || (terminal && i === current);
        const active = i === current && !terminal;
        const danger = active && status === "disputed";
        return (
          <li key={label} aria-current={active ? "step" : undefined} className="min-w-0">
            <div
              className={cn(
                "h-1 rounded-full",
                done ? "bg-success/70" : active ? (danger ? "bg-danger" : "bg-accent") : "bg-tint/[0.07]",
              )}
            />
            <div className="mt-2 hidden items-center gap-1.5 sm:flex">
              {done && <Check className="size-3 shrink-0 text-success" aria-hidden />}
              <span
                className={cn(
                  "truncate text-xs",
                  active ? (danger ? "font-medium text-danger" : "font-medium text-ink") : done ? "text-ink-2" : "text-ink-4",
                )}
              >
                {label}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
    <p className={cn("mt-2.5 text-xs font-medium sm:hidden", status === "disputed" ? "text-danger" : "text-ink")}>
      {terminal ? `Complete · ${currentLabel}` : `Step ${current + 1} of ${labels.length} · ${currentLabel}`}
    </p>
    </>
  );
}
