import { cn } from "@/lib/cn";
import { DISPUTE_STAGE, DISPUTE_STAGE_ORDER } from "@/lib/status";
import type { DisputeStage } from "@/types/domain";

/** Five-segment progress rail for the dispute lifecycle. */
export function StageRail({ stage, className, showLabel = false }: { stage: DisputeStage; className?: string; showLabel?: boolean }) {
  const idx = DISPUTE_STAGE_ORDER.indexOf(stage);
  const resolved = stage === "resolved";
  return (
    <div className={cn("min-w-0", className)}>
      <div
        className="flex gap-1"
        role="img"
        aria-label={`Stage ${idx + 1} of ${DISPUTE_STAGE_ORDER.length}: ${DISPUTE_STAGE[stage].label}`}
      >
        {DISPUTE_STAGE_ORDER.map((s, i) => (
          <span
            key={s}
            className={cn(
              "h-1 flex-1 rounded-full",
              resolved
                ? "bg-success/70"
                : i < idx
                  ? "bg-ink-3"
                  : i === idx
                    ? "bg-accent"
                    : "bg-tint/[0.08]",
            )}
          />
        ))}
      </div>
      {showLabel && (
        <p className="mt-1.5 text-xs text-ink-3">
          Step {idx + 1} of {DISPUTE_STAGE_ORDER.length}
        </p>
      )}
    </div>
  );
}
