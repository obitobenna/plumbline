"use client";

import { createAssociatedTokenAccountIdempotentInstruction } from "@solana/spl-token";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, Transaction } from "@solana/web3.js";
import { Check, CircleAlert, ExternalLink, FileSearch, Landmark, Link2, PackageCheck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { recordFundingAction, recordReleaseAction, submitDeliveryAction } from "@/app/(app)/agreements/escrow-actions";
import { useWorkspace } from "@/components/shell/WorkspaceProvider";
import { useBalances } from "@/components/solana/useBalances";
import { Amount, Mono } from "@/components/ui/Amount";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { FormField, ListEditor, TextArea, TextInput } from "@/components/ui/Form";
import { Notice, Spinner } from "@/components/ui/States";
import { RelativeTime } from "@/components/ui/Time";
import { cn } from "@/lib/cn";
import { formatUsdc } from "@/lib/format";
import { ARBITER, PROGRAM_ID, USDC_MINT, explorerAddress, explorerTx, shortAddress, toBaseUnits } from "@/lib/solana/config";
import { waitForSignature } from "@/lib/solana/confirm";
import { findEscrowAddress, fundInstruction, releaseInstruction, tokenAccountOf } from "@/lib/solana/escrow";
import type { Agreement, Delivery, EscrowRef } from "@/types/domain";

/* ───────────────────────────── Shared tx helper ───────────────────────────── */

function friendlyWalletError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/reject|denied|cancel/i.test(msg)) return "You cancelled the transaction in your wallet. Nothing was sent.";
  if (/insufficient|0x1\b/i.test(msg)) return "Not enough USDC or SOL in this wallet for this transaction.";
  if (/already in use/i.test(msg)) return "An escrow already exists for this agreement on-chain.";
  return `The transaction failed: ${msg.slice(0, 180)}`;
}

/**
 * Sends a transaction with the connected wallet as fast as possible:
 * - a recent blockhash is prefetched (and kept fresh) while the dialog is open,
 *   so clicking the button opens the wallet immediately with no network wait;
 * - confirmation polls the signature status instead of a slow websocket.
 */
function useSendTx(active = true) {
  const { connection } = useConnection();
  const { sendTransaction, publicKey } = useWallet();
  const cached = useRef<{ blockhash: string; at: number } | null>(null);

  useEffect(() => {
    if (!active) return;
    let live = true;
    const load = () =>
      connection
        .getLatestBlockhash("confirmed")
        .then((b) => {
          if (live) cached.current = { blockhash: b.blockhash, at: Date.now() };
        })
        .catch(() => undefined);
    void load();
    const t = setInterval(load, 20_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [connection, active]);

  return useCallback(
    async (tx: Transaction) => {
      if (publicKey) tx.feePayer = publicKey;
      const fresh = cached.current && Date.now() - cached.current.at < 45_000 ? cached.current.blockhash : null;
      tx.recentBlockhash = fresh ?? (await connection.getLatestBlockhash("confirmed")).blockhash;
      const signature = await sendTransaction(tx, connection, { preflightCommitment: "confirmed", maxRetries: 5 });
      await waitForSignature(connection, signature);
      return signature;
    },
    [connection, sendTransaction, publicKey],
  );
}

/* ───────────────────────────── Fund escrow ───────────────────────────── */

export function FundEscrowDialog({ open, onClose, agreement }: { open: boolean; onClose: () => void; agreement: Agreement }) {
  const router = useRouter();
  const { setWalletOpen } = useWorkspace();
  const { publicKey, connected } = useWallet();
  const { usdc, refresh } = useBalances();
  const sendTx = useSendTx(open);
  const [worker, setWorker] = useState("");
  const [step, setStep] = useState<"idle" | "signing" | "verifying">("idle");
  const [error, setError] = useState<string | null>(null);

  let workerKey: PublicKey | null = null;
  let workerError: string | undefined;
  if (worker.trim()) {
    try {
      workerKey = new PublicKey(worker.trim());
      if (publicKey && workerKey.equals(publicKey)) workerError = "The worker must be a different wallet from the buyer.";
    } catch {
      workerError = "Not a valid Solana address.";
    }
  }
  const insufficient = usdc !== null && usdc < agreement.amount;
  const ready = connected && publicKey && workerKey && !workerError && !insufficient && PROGRAM_ID && ARBITER;

  async function fund() {
    if (!ready || !publicKey || !workerKey || !PROGRAM_ID || !ARBITER) return;
    setError(null);
    setStep("signing");
    try {
      const tx = new Transaction().add(
        fundInstruction({
          programId: PROGRAM_ID,
          agreementId: agreement.id,
          buyer: publicKey,
          worker: workerKey,
          arbiter: ARBITER,
          mint: USDC_MINT,
          amount: toBaseUnits(agreement.amount),
        }),
      );
      const signature = await sendTx(tx);
      setStep("verifying");
      const r = await recordFundingAction(agreement.id, signature);
      if (!r.ok) throw new Error(r.error);
      void refresh();
      onClose();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error && e.message.startsWith("The ") ? e.message : friendlyWalletError(e));
    } finally {
      setStep("idle");
    }
  }

  const escrowAddress = PROGRAM_ID ? findEscrowAddress(PROGRAM_ID, agreement.id).toBase58() : null;

  return (
    <Dialog
      open={open}
      onClose={step === "idle" ? onClose : () => {}}
      title="Fund escrow on Solana"
      description="Your wallet moves the reward into a vault owned by the Plumbline program. Only the buyer's release or an approved verdict can move it out."
      icon={<Landmark />}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={step !== "idle"}>
            Cancel
          </Button>
          {connected ? (
            <Button variant="primary" onClick={fund} disabled={!ready || step !== "idle"}>
              {step !== "idle" ? <Spinner /> : <Landmark />}
              {step === "signing" ? "Confirm in wallet…" : step === "verifying" ? "Verifying on-chain…" : `Fund ${formatUsdc(agreement.amount)} USDC`}
            </Button>
          ) : (
            <Button variant="primary" onClick={() => setWalletOpen(true)}>
              Connect wallet
            </Button>
          )}
        </>
      }
    >
      <dl className="divide-y divide-line rounded-lg bg-canvas/60 text-[13px] ring-1 ring-inset ring-line">
        <div className="flex justify-between px-4 py-2.5">
          <dt className="text-ink-3">Amount</dt>
          <dd><Amount value={agreement.amount} className="font-semibold text-ink" /></dd>
        </div>
        <div className="flex justify-between gap-3 px-4 py-2.5">
          <dt className="text-ink-3">Buyer wallet</dt>
          <dd className="num font-mono text-ink-2">{publicKey ? shortAddress(publicKey.toBase58(), 6) : "Not connected"}</dd>
        </div>
        <div className="flex justify-between gap-3 px-4 py-2.5">
          <dt className="text-ink-3">Your devnet USDC</dt>
          <dd className={cn("num", insufficient ? "text-danger" : "text-ink-2")}>{usdc === null ? "—" : formatUsdc(usdc)}</dd>
        </div>
        <div className="flex justify-between gap-3 px-4 py-2.5">
          <dt className="text-ink-3">Arbiter</dt>
          <dd className="num font-mono text-ink-2">{ARBITER ? shortAddress(ARBITER.toBase58(), 6) : "—"}</dd>
        </div>
        {escrowAddress && (
          <div className="flex justify-between gap-3 px-4 py-2.5">
            <dt className="text-ink-3">Escrow account</dt>
            <dd className="num font-mono text-ink-2">{shortAddress(escrowAddress, 6)}</dd>
          </div>
        )}
      </dl>

      <FormField
        label="Worker's wallet address"
        htmlFor="worker-wallet"
        className="mt-4"
        error={workerError}
        hint="The Solana wallet that receives payment when the delivery is accepted or a verdict pays out."
      >
        <TextInput
          id="worker-wallet"
          value={worker}
          onChange={(e) => setWorker(e.target.value)}
          placeholder="e.g. 7xKX…a9Qp"
          className="num font-mono text-[13px]"
          invalid={Boolean(workerError)}
          autoComplete="off"
          spellCheck={false}
        />
      </FormField>

      {insufficient && (
        <Notice icon={<CircleAlert />} title="Not enough devnet USDC" className="mt-4">
          Get test USDC at faucet.circle.com (Solana Devnet), then reopen this dialog.
        </Notice>
      )}
      {error && (
        <Notice icon={<CircleAlert />} title="Escrow not funded" className="mt-4">
          {error}
        </Notice>
      )}
    </Dialog>
  );
}

/* ───────────────────────────── Accept delivery (release) ───────────────────────────── */

export function useAcceptDelivery(agreement: Agreement) {
  const router = useRouter();
  const { publicKey, connected } = useWallet();
  const { setWalletOpen } = useWorkspace();
  const sendTx = useSendTx();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const escrow = agreement.escrow;

  const accept = useCallback(async () => {
    setError(null);
    if (!escrow?.buyerWallet || !escrow.workerWallet || !PROGRAM_ID) return setError("This agreement has no on-chain escrow.");
    if (!connected || !publicKey) return setWalletOpen(true);
    if (publicKey.toBase58() !== escrow.buyerWallet) {
      return setError(`Connect the buyer wallet that funded this escrow (${shortAddress(escrow.buyerWallet, 6)}).`);
    }
    setBusy(true);
    try {
      const worker = new PublicKey(escrow.workerWallet);
      const tx = new Transaction().add(
        createAssociatedTokenAccountIdempotentInstruction(publicKey, tokenAccountOf(worker, USDC_MINT), worker, USDC_MINT),
        releaseInstruction({ programId: PROGRAM_ID, agreementId: agreement.id, buyer: publicKey, worker, mint: USDC_MINT }),
      );
      const signature = await sendTx(tx);
      const r = await recordReleaseAction(agreement.id, signature);
      if (!r.ok) throw new Error(r.error);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error && e.message.startsWith("The ") ? e.message : friendlyWalletError(e));
    } finally {
      setBusy(false);
    }
  }, [agreement.id, connected, escrow, publicKey, router, sendTx, setWalletOpen]);

  return { accept, busy, error, clearError: () => setError(null) };
}

/* ───────────────────────────── Submit delivery ───────────────────────────── */

export function SubmitDeliveryDialog({ open, onClose, agreement }: { open: boolean; onClose: () => void; agreement: Agreement }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [urls, setUrls] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const r = await submitDeliveryAction(agreement.id, note, urls).catch(() => ({ ok: false as const, error: "The server could not be reached." }));
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onClose();
    setNote("");
    setUrls([]);
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onClose={busy ? () => {} : onClose}
      title="Submit delivery"
      description="Add the URLs that prove the work was done. Plumbline inspects each one independently with Firecrawl and checks it against every acceptance criterion."
      icon={<PackageCheck />}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={busy || urls.length === 0}>
            {busy ? <Spinner /> : <PackageCheck />} {busy ? "Inspecting evidence…" : "Submit for inspection"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Evidence URLs" htmlFor="delivery-urls" hint="One per delivered item, e.g. each supplier's website. Up to 10.">
          <ListEditor id="delivery-urls" items={urls} onChange={setUrls} placeholder="https://…" max={10} />
        </FormField>
        <FormField label="Note to the buyer" htmlFor="delivery-note" optional>
          <TextArea id="delivery-note" value={note} onChange={(e) => setNote(e.target.value)} className="min-h-20" placeholder="What was delivered and how it meets the criteria." />
        </FormField>
      </div>
      {busy && (
        <p className="mt-4 flex items-center gap-2 text-xs text-ink-2" role="status">
          <Spinner className="size-3.5" /> Firecrawl is visiting each page. This can take up to a minute.
        </p>
      )}
      {error && (
        <Notice icon={<CircleAlert />} title="Delivery not submitted" className="mt-4">
          {error}
        </Notice>
      )}
    </Dialog>
  );
}

/* ───────────────────────────── Display ───────────────────────────── */

function ExplorerLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-[12px] text-accent-ink underline-offset-2 hover:underline">
      {children}
      <ExternalLink className="size-3" aria-hidden />
    </a>
  );
}

/** Escrow details for an on-chain escrow, with explorer links. */
export function OnchainEscrowDetails({ escrow }: { escrow: EscrowRef }) {
  return (
    <dl className="mt-1.5 space-y-1.5 text-xs">
      <div className="flex justify-between gap-2">
        <dt className="text-ink-3">Account</dt>
        <dd><ExplorerLink href={explorerAddress(escrow.account)}>{shortAddress(escrow.account, 5)}</ExplorerLink></dd>
      </div>
      {escrow.fundSignature && (
        <div className="flex justify-between gap-2">
          <dt className="text-ink-3">Funding tx</dt>
          <dd><ExplorerLink href={explorerTx(escrow.fundSignature)}>{shortAddress(escrow.fundSignature, 5)}</ExplorerLink></dd>
        </div>
      )}
      {escrow.payoutSignature && (
        <div className="flex justify-between gap-2">
          <dt className="text-ink-3">Payout tx</dt>
          <dd><ExplorerLink href={explorerTx(escrow.payoutSignature)}>{shortAddress(escrow.payoutSignature, 5)}</ExplorerLink></dd>
        </div>
      )}
      {escrow.buyerWallet && (
        <div className="flex justify-between gap-2">
          <dt className="text-ink-3">Buyer</dt>
          <dd><ExplorerLink href={explorerAddress(escrow.buyerWallet)}>{shortAddress(escrow.buyerWallet)}</ExplorerLink></dd>
        </div>
      )}
      {escrow.workerWallet && (
        <div className="flex justify-between gap-2">
          <dt className="text-ink-3">Worker</dt>
          <dd><ExplorerLink href={explorerAddress(escrow.workerWallet)}>{shortAddress(escrow.workerWallet)}</ExplorerLink></dd>
        </div>
      )}
      {escrow.workerBps !== undefined && (
        <div className="flex justify-between gap-2">
          <dt className="text-ink-3">Paid to worker</dt>
          <dd className="num text-ink">{escrow.workerBps / 100}%</dd>
        </div>
      )}
      <p className="flex items-center gap-1.5 pt-1 text-success">
        <Link2 className="size-3.5" aria-hidden /> Verified on Solana Devnet
      </p>
    </dl>
  );
}

const STATUS_STYLE = {
  pass: { label: "Pass", tone: "success" as const, icon: Check },
  fail: { label: "Fails criteria", tone: "danger" as const, icon: X },
  error: { label: "Not reachable", tone: "warning" as const, icon: CircleAlert },
  skipped: { label: "Not inspected", tone: "neutral" as const, icon: CircleAlert },
};

/** The worker's delivery with Firecrawl's independent inspection of each URL. */
export function DeliveryCard({ delivery }: { delivery: Delivery }) {
  const passing = delivery.inspections.filter((i) => i.status === "pass").length;
  return (
    <Card>
      <CardHeader
        title="Delivery"
        description={
          <>
            Submitted by {delivery.submittedBy} · <RelativeTime at={delivery.submittedAt} />
          </>
        }
        icon={<FileSearch />}
        action={
          <Badge tone={passing === delivery.inspections.length ? "success" : passing === 0 ? "danger" : "warning"}>
            {passing} / {delivery.inspections.length} pass inspection
          </Badge>
        }
      />
      {delivery.note && <p className="border-t border-line px-5 py-3 text-[13px] leading-5 text-ink-2">{delivery.note}</p>}
      <ul className="divide-y divide-line border-t border-line">
        {delivery.inspections.map((i) => {
          const st = STATUS_STYLE[i.status];
          return (
            <li key={i.url} className="px-5 py-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <a href={i.url} target="_blank" rel="noreferrer" className="block truncate text-[13px] font-medium text-ink hover:underline">
                    {i.title || i.url}
                  </a>
                  <span className="block truncate font-mono text-[11px] text-ink-3">{i.url}</span>
                </div>
                <Badge tone={st.tone}>
                  <st.icon aria-hidden /> {st.label}
                </Badge>
              </div>
              {i.summary && <p className="mt-1.5 text-xs leading-[18px] text-ink-2">{i.summary}</p>}
              {i.criteria && i.criteria.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {i.criteria.map((c) => (
                    <li key={c.label} className="flex gap-2 text-xs leading-[18px]">
                      {c.met ? <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden /> : <X className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden />}
                      <span>
                        <span className="text-ink">{c.label}</span> <span className="text-ink-3">— {c.reason}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-[11px] text-ink-4">
                {i.inspectedBy}
                {i.contentHash && <> · <Mono>sha256:{i.contentHash.slice(0, 12)}…</Mono></>}
                {i.httpStatus !== undefined && <> · HTTP {i.httpStatus}</>}
              </p>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
