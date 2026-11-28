"use client";

import { Scale } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { openDisputeAction } from "@/app/(app)/disputes/actions";
import { useAgent, useWorkspace } from "@/components/shell/WorkspaceProvider";
import { Amount } from "@/components/ui/Amount";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FormField, ListEditor, TextArea } from "@/components/ui/Form";
import { Notice, Spinner } from "@/components/ui/States";
import type { Agreement } from "@/types/domain";

const MIN_REASON = 20;

/** Buyer contests a delivery: states what is wrong and the specific claims. */
export function OpenDisputeDialog({
  open,
  onClose,
  agreement,
}: {
  open: boolean;
  onClose: () => void;
  agreement: Agreement;
}) {
  const router = useRouter();
  const { dataSource } = useWorkspace();
  const buyer = useAgent(agreement.buyerId);
  const [reason, setReason] = useState("");
  const [claims, setClaims] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tooShort = reason.trim().length < MIN_REASON;

  async function submit() {
    setBusy(true);
    setError(null);
    const r = await openDisputeAction(agreement.id, reason, claims).catch(() => ({
      ok: false as const,
      error: "The server could not be reached. Nothing was changed.",
    }));
    setBusy(false);
    if (!r.ok) return setError(r.error);
    if (r.mode === "local") {
      return setError("Opening a dispute needs the database. Connect Supabase to file real disputes.");
    }
    onClose();
    setReason("");
    setClaims([]);
    router.push(`/disputes/${r.disputeId}`);
  }

  return (
    <Dialog
      open={open}
      onClose={busy ? () => {} : onClose}
      title="Open a dispute"
      description="Escrow stays locked while the case is reviewed. Be specific: the arbiter checks each claim against the acceptance criteria."
      icon={<Scale />}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={tooShort || busy}>
            {busy ? <Spinner /> : <Scale />} {busy ? "Opening dispute…" : "Open dispute"}
          </Button>
        </>
      }
    >
      <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-canvas/60 px-4 py-3 text-[13px] ring-1 ring-inset ring-line">
        <span className="min-w-0">
          <span className="block truncate font-medium text-ink">{agreement.title}</span>
          <span className="text-xs text-ink-3">{agreement.id} · locked amount</span>
        </span>
        <Amount value={agreement.amount} className="font-semibold text-ink" />
      </div>

      <div className="space-y-4">
        <FormField
          label="What is wrong with the delivery?"
          htmlFor="dispute-reason"
          counter={`${reason.trim().length}/${MIN_REASON}+`}
          hint="Refer to the acceptance criteria where you can."
        >
          <TextArea
            id="dispute-reason"
            data-autofocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Only 6 of the 10 records meet every acceptance criterion. Records 7–10 fail website or contact checks."
            className="min-h-28"
          />
        </FormField>
        <FormField label="Specific claims" htmlFor="dispute-claims" optional hint="One per line item. Each becomes a point the worker must answer.">
          <ListEditor id="dispute-claims" items={claims} onChange={setClaims} placeholder="e.g. Record 7 — website does not resolve" />
        </FormField>
      </div>

      {error && (
        <Notice icon={<Scale />} title="Dispute not opened" className="mt-4">
          {error}
        </Notice>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-ink-3">
        <Badge tone="neutral">On behalf of the buyer · {buyer.name}</Badge>
        {dataSource === "supabase" ? "Recorded in the case history with your name." : "Demo mode: disputes cannot be filed without a database."}
      </div>
    </Dialog>
  );
}
