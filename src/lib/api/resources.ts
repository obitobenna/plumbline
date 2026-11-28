import "server-only";
import { createAssociatedTokenAccountIdempotentInstruction } from "@solana/spl-token";
import { PublicKey, Transaction } from "@solana/web3.js";
import { canAccessAgreement, visibleAgreements, visibleDisputes } from "@/lib/scope";
import { ARBITER, PROGRAM_ID, USDC_MINT, escrowEnabled, explorerAddress, toBaseUnits } from "@/lib/solana/config";
import { findEscrowAddress, findVaultAddress, fundInstruction, releaseInstruction, tokenAccountOf } from "@/lib/solana/escrow";
import { connection } from "@/lib/solana/server";
import type { Viewer } from "@/lib/viewer";
import { getAgreementFresh, listAgreementsFresh } from "@/services/agreements";
import { getDisputeFresh, listDisputesFresh } from "@/services/disputes";
import type { Agent, Agreement, Dispute } from "@/types/domain";
import { ApiError } from "./http";

/** Viewer-scoped, uncached reads and public JSON shapes for the API. */

export function serializeAgreement(a: Agreement) {
  const { createdBy: _owner, ...rest } = a;
  void _owner;
  return {
    object: "agreement" as const,
    ...rest,
    escrowAddress: PROGRAM_ID ? findEscrowAddress(PROGRAM_ID, a.id).toBase58() : null,
    url: `/agreements/${a.id}`,
  };
}

export function serializeDispute(d: Dispute) {
  return { object: "dispute" as const, ...d, url: `/disputes/${d.id}` };
}

export function serializeAgent(a: Agent) {
  return { object: "agent" as const, ...a };
}

export async function listMyAgreements(viewer: Viewer): Promise<Agreement[]> {
  return visibleAgreements(await listAgreementsFresh(), viewer);
}

export async function getMyAgreement(viewer: Viewer, id: string): Promise<Agreement> {
  const a = await getAgreementFresh(id.toUpperCase());
  if (!a || !canAccessAgreement(a, viewer)) throw new ApiError(404, "not_found", `No agreement ${id} for this API key.`);
  return a;
}

export async function listMyDisputes(viewer: Viewer): Promise<Dispute[]> {
  const agreements = await listMyAgreements(viewer);
  return visibleDisputes(await listDisputesFresh(), agreements);
}

export async function getMyDispute(viewer: Viewer, id: string): Promise<Dispute> {
  const d = await getDisputeFresh(id.toUpperCase());
  if (d) {
    const a = await getAgreementFresh(d.agreementId);
    if (a && canAccessAgreement(a, viewer)) return d;
  }
  throw new ApiError(404, "not_found", `No dispute ${id} for this API key.`);
}

/* ─────────────── Unsigned transactions (the agent signs with its own wallet) ─────────────── */

function wallet(value: unknown, field: string): PublicKey {
  if (typeof value !== "string" || !value.trim()) throw new ApiError(400, "invalid_request", `\`${field}\` is required (a Solana address).`);
  try {
    return new PublicKey(value.trim());
  } catch {
    throw new ApiError(400, "invalid_request", `\`${field}\` is not a valid Solana address.`);
  }
}

function requireEscrow() {
  if (!escrowEnabled || !PROGRAM_ID || !ARBITER) throw new ApiError(503, "not_configured", "The escrow program is not configured in this deployment.");
  return { programId: PROGRAM_ID, arbiter: ARBITER };
}

async function finalize(tx: Transaction, feePayer: PublicKey) {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = feePayer;
  return {
    transaction: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"),
    encoding: "base64" as const,
    lastValidBlockHeight,
  };
}

/** Builds the buyer's `fund` transaction. Plumbline never signs or holds it. */
export async function buildFundTransaction(agreement: Agreement, body: Record<string, unknown>) {
  const { programId, arbiter } = requireEscrow();
  if (agreement.status !== "draft" && agreement.status !== "awaiting_funding") throw new ApiError(409, "conflict", "This agreement is already funded.");
  const buyer = wallet(body.buyerWallet, "buyerWallet");
  const worker = wallet(body.workerWallet, "workerWallet");
  if (buyer.equals(worker)) throw new ApiError(400, "invalid_request", "The worker must be a different wallet from the buyer.");
  const tx = new Transaction().add(
    fundInstruction({ programId, agreementId: agreement.id, buyer, worker, arbiter, mint: USDC_MINT, amount: toBaseUnits(agreement.amount) }),
  );
  const escrow = findEscrowAddress(programId, agreement.id);
  return {
    object: "unsigned_transaction" as const,
    action: "fund" as const,
    network: "solana-devnet" as const,
    ...(await finalize(tx, buyer)),
    signer: buyer.toBase58(),
    escrowAddress: escrow.toBase58(),
    vaultAddress: findVaultAddress(programId, escrow).toBase58(),
    explorer: explorerAddress(escrow.toBase58()),
    next: `Sign and send with ${buyer.toBase58()}, then POST /api/v1/agreements/${agreement.id}/funding with { "signature": "…" }.`,
  };
}

/** Builds the buyer's `release` transaction (accept the delivery, pay the worker in full). */
export async function buildReleaseTransaction(agreement: Agreement) {
  const { programId } = requireEscrow();
  const escrow = agreement.escrow;
  if (!escrow?.buyerWallet || !escrow.workerWallet || escrow.provenance !== "onchain") throw new ApiError(409, "conflict", "This agreement has no on-chain escrow.");
  if (agreement.status !== "submitted" && agreement.status !== "under_review") throw new ApiError(409, "conflict", "Only a submitted delivery can be accepted.");
  const buyer = new PublicKey(escrow.buyerWallet);
  const worker = new PublicKey(escrow.workerWallet);
  const tx = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(buyer, tokenAccountOf(worker, USDC_MINT), worker, USDC_MINT),
    releaseInstruction({ programId, agreementId: agreement.id, buyer, worker, mint: USDC_MINT }),
  );
  return {
    object: "unsigned_transaction" as const,
    action: "release" as const,
    network: "solana-devnet" as const,
    ...(await finalize(tx, buyer)),
    signer: buyer.toBase58(),
    escrowAddress: findEscrowAddress(programId, agreement.id).toBase58(),
    next: `Sign and send with ${buyer.toBase58()}, then POST /api/v1/agreements/${agreement.id}/release with { "signature": "…" }.`,
  };
}
