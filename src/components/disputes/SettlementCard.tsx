"use client";

import { Check, CircleDashed, Landmark, Link2Off } from "lucide-react";
import { Badge, SettlementStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice, Spinner } from "@/components/ui/States";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { explorerTx } from "@/lib/solana/config";
import { SETTLEMENT_STATUS } from "@/lib/status";
import type { Settlement, SettlementStatus } from "@/types/domain";

const FLOW: SettlementStatus[] = ["proposed", "approved", "awaiting_authorization", "executed"];

export function SettlementCard({
  settlement,
  onExecute,
  executing,
  executeMessage,
}: {
  settlement: Settlement;
  onExecute: () => void;
  executing: boolean;
  executeMessage: string | null;
}) {
  const idx = FLOW.indexOf(settlement.status === "failed" ? "executed" : settlement.status);
  const simulatedExecution = settlement.status === "executed" && settlement.provenance !== "onchain";
  const verified = settlement.status === "executed" && settlement.provenance === "onchain" && settlement.signature;

  return (
    <Card>
      <div className="flex items-center gap-2 border-b border-line px-5 py-3">
        <Landmark className="size-4 text-ink-3" aria-hidden />
        <p className="text-sm font-medium text-ink">Settlement</p>
        <div className="ml-auto">
          {simulatedExecution ? <Badge tone="warning" dot>Executed · simulated</Badge> : <SettlementStatusBadge status={settlement.status} />}
        </div>
      </div>

      <div className="px-5 py-4">
        {settlement.status === "not_started" ? (
          <p className="text-[13px] leading-5 text-ink-3">Settlement begins after a verdict is proposed. Escrow remains locked.</p>
        ) : (
          <ol className="space-y-0">
            {FLOW.map((s, i) => {
              const done = i < idx || (i === idx && s === "executed");
              const current = i === idx && s !== "executed";
              return (
                <li key={s} className="relative flex items-start gap-3 pb-3.5 last:pb-0">
                  {i < FLOW.length - 1 && <span className={cn("absolute left-[9px] top-5 bottom-0 w-px", done ? "bg-success/30" : "bg-line")} aria-hidden />}
                  <span
                    className={cn(
                      "relative grid size-[19px] shrink-0 place-items-center rounded-full ring-1 ring-inset",
                      done && "bg-success/15 text-success ring-success/30",
                      current && "bg-accent/15 text-accent-ink ring-accent/40",
                      !done && !current && "text-ink-4 ring-line-2",
                    )}
                  >
                    {done ? <Check className="size-3" /> : current ? <span className="size-1.5 rounded-full bg-accent" /> : null}
                  </span>
                  <div className="min-w-0">
                    <p className={cn("text-[13px] leading-[19px]", current || done ? "text-ink" : "text-ink-3")}>
                      {SETTLEMENT_STATUS[s].label}
                      {s === "executed" && simulatedExecution && <span className="text-warning"> (simulated)</span>}
                    </p>
                    {current && <p className="mt-0.5 text-xs leading-[18px] text-ink-3">{SETTLEMENT_STATUS[s].description}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <div className="mt-4 space-y-1.5 border-t border-line pt-3.5">
          <p className="eyebrow">Authorization</p>
          {settlement.authorizers.map((a) => (
            <div key={a.label} className="flex items-center justify-between gap-3 text-xs">
              <span className="text-ink-2">{a.label}</span>
              <span className={a.state === "signed" ? "text-success" : "text-ink-3"}>
                {a.state === "signed" ? "Complete" : a.state === "pending" ? "Pending" : "Not required"}
              </span>
            </div>
          ))}
        </div>

        <div
          className={cn(
            "mt-4 flex items-start gap-2.5 rounded-md px-3 py-2.5 text-xs leading-[18px] ring-1 ring-inset",
            simulatedExecution ? "hatch ring-warning/25" : "bg-canvas/60 ring-line",
          )}
        >
          <Link2Off className="mt-px size-3.5 shrink-0 text-ink-3" aria-hidden />
          <span className="text-ink-2">
            {verified ? (
              <>
                Paid out on Solana Devnet.{" "}
                <a href={explorerTx(settlement.signature!)} target="_blank" rel="noreferrer" className="font-mono text-accent-ink underline-offset-2 hover:underline">
                  View transaction ↗
                </a>
              </>
            ) : simulatedExecution ? (
              <>Simulated execution recorded {formatDateTime(settlement.updatedAt)} UTC. No on-chain transaction exists and no funds moved.</>
            ) : (
              <>No on-chain transaction exists for this case. Funds remain locked in escrow.</>
            )}
          </span>
        </div>

        {settlement.status === "awaiting_authorization" && (
          <Button variant="secondary" className="mt-3 w-full" onClick={onExecute} disabled={executing}>
            {executing ? <Spinner /> : <CircleDashed />} Request execution
          </Button>
        )}
        {executeMessage && (
          <Notice icon={<CircleDashed />} title="Execution not available" className="mt-3">
            {executeMessage}
          </Notice>
        )}
      </div>
    </Card>
  );
}
