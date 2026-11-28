"use server";

import { updateTag } from "next/cache";
import { getActor } from "@/lib/actor";
import { actorCanAccess, NO_ACCESS } from "@/lib/viewer";
import { inspectUrl } from "@/lib/firecrawl";
import { escrowEnabled, USDC_MINT } from "@/lib/solana/config";
import { confirmSignature, EscrowVerificationError, verifyEscrow } from "@/lib/solana/server";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { ACTIVITY_TAG, recordActivity } from "@/services/activity";
import { AGREEMENTS_TAG, getAgreementFresh, updateAgreement } from "@/services/agreements";
import type { Delivery } from "@/types/domain";

/**
 * On-chain escrow and delivery actions for agreements.
 * The browser signs fund/release with the user's wallet; these actions then
 * re-read the escrow program account on Solana and only record what verifies.
 */

export type EscrowActionResult = { ok: true } | { ok: false; error: string };

const SIG = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;

async function guard(): Promise<{ ok: false; error: string } | { ok: true; actor: { userId: string | null; userName: string } }> {
  const actor = await getActor();
  if (!actor) return { ok: false, error: "Your session has expired. Sign in again." };
  if (!isSupabaseConfigured()) return { ok: false, error: "On-chain escrow needs the database to be configured." };
  if (!escrowEnabled) return { ok: false, error: "The escrow program is not configured (NEXT_PUBLIC_PLUMBLINE_PROGRAM_ID)." };
  return { ok: true, actor };
}

function fail(err: unknown, fallback: string): { ok: false; error: string } {
  if (err instanceof EscrowVerificationError) return { ok: false, error: err.message };
  console.error(err);
  return { ok: false, error: err instanceof Error && err.message.includes("changed state") ? err.message : fallback };
}

async function logActivity(e: Parameters<typeof recordActivity>[0]) {
  try {
    await recordActivity(e);
    updateTag(ACTIVITY_TAG);
  } catch (err) {
    console.error(err);
  }
}

/** Buyer funded the escrow in their wallet → verify on-chain, then mark the agreement funded. */
export async function recordFundingAction(agreementId: string, signature: string): Promise<EscrowActionResult> {
  const g = await guard();
  if (!g.ok) return g;
  if (!SIG.test(signature)) return { ok: false, error: "Invalid transaction signature." };
  try {
    const agreement = await getAgreementFresh(agreementId);
    if (!agreement) return { ok: false, error: "Agreement not found." };
    if (!actorCanAccess(agreement, g.actor.userId)) return NO_ACCESS;
    if (agreement.status !== "draft" && agreement.status !== "awaiting_funding") {
      return { ok: false, error: "This agreement is already funded." };
    }
    await confirmSignature(signature);
    const escrow = await verifyEscrow(agreementId, { amountUsdc: agreement.amount, state: "funded" });
    await updateAgreement(
      agreementId,
      {
        status: "funded",
        fundedAt: new Date(escrow.createdAt * 1000).toISOString(),
        escrow: {
          account: escrow.address,
          network: "solana-devnet",
          provenance: "onchain",
          fundSignature: signature,
          buyerWallet: escrow.buyer,
          workerWallet: escrow.worker,
          mint: USDC_MINT.toBase58(),
        },
      },
      ["draft", "awaiting_funding"],
    );
    updateTag(AGREEMENTS_TAG);
    await logActivity({ kind: "agreement_funded", title: `${agreement.title} funded on Solana`, agreementId, amount: agreement.amount, ...g.actor });
    return { ok: true };
  } catch (err) {
    return fail(err, "The funding could not be verified on-chain.");
  }
}

/** Buyer released the escrow in their wallet → verify on-chain, then mark the agreement settled. */
export async function recordReleaseAction(agreementId: string, signature: string): Promise<EscrowActionResult> {
  const g = await guard();
  if (!g.ok) return g;
  if (!SIG.test(signature)) return { ok: false, error: "Invalid transaction signature." };
  try {
    const agreement = await getAgreementFresh(agreementId);
    if (agreement && !actorCanAccess(agreement, g.actor.userId)) return NO_ACCESS;
    if (!agreement?.escrow || agreement.escrow.provenance !== "onchain") return { ok: false, error: "This agreement has no on-chain escrow." };
    if (agreement.status !== "submitted" && agreement.status !== "under_review") {
      return { ok: false, error: "Only a submitted delivery can be accepted." };
    }
    await confirmSignature(signature);
    await verifyEscrow(agreementId, { amountUsdc: agreement.amount, state: "released" });
    await updateAgreement(
      agreementId,
      { status: "settled", escrow: { ...agreement.escrow, payoutSignature: signature, workerBps: 10_000 } },
      ["submitted", "under_review"],
    );
    updateTag(AGREEMENTS_TAG);
    await logActivity({ kind: "settlement_executed", title: `${agreement.title} accepted — escrow released`, agreementId, amount: agreement.amount, ...g.actor });
    return { ok: true };
  } catch (err) {
    return fail(err, "The release could not be verified on-chain.");
  }
}

/** Worker submits the delivery. Each URL is inspected independently with Firecrawl. */
export async function submitDeliveryAction(agreementId: string, note: string, urls: string[]): Promise<EscrowActionResult> {
  const actor = await getActor();
  if (!actor) return { ok: false, error: "Your session has expired. Sign in again." };
  if (!isSupabaseConfigured()) return { ok: false, error: "Submitting deliveries needs the database to be configured." };

  const clean = [...new Set(urls.map((u) => u.trim()).filter(Boolean))];
  if (clean.length === 0) return { ok: false, error: "Add at least one URL as evidence." };
  if (clean.length > 10) return { ok: false, error: "Submit at most 10 URLs." };
  for (const u of clean) {
    try {
      const p = new URL(u);
      if (p.protocol !== "https:" && p.protocol !== "http:") throw new Error();
    } catch {
      return { ok: false, error: `Not a valid web address: ${u}` };
    }
  }

  try {
    const agreement = await getAgreementFresh(agreementId);
    if (!agreement) return { ok: false, error: "Agreement not found." };
    if (!actorCanAccess(agreement, actor.userId)) return NO_ACCESS;
    if (agreement.status !== "funded" && agreement.status !== "in_progress") {
      return { ok: false, error: "Deliveries can only be submitted for funded agreements." };
    }
    const context = { title: agreement.title, instructions: agreement.instructions, criteria: agreement.criteria.map((c) => c.label) };
    const inspections = await Promise.all(clean.map((u) => inspectUrl(u, context)));
    const delivery: Delivery = {
      note: note.trim().slice(0, 2000),
      urls: clean,
      submittedAt: new Date().toISOString(),
      submittedBy: actor.userName,
      inspections,
    };
    await updateAgreement(agreementId, { status: "submitted", delivery }, ["funded", "in_progress"]);
    updateTag(AGREEMENTS_TAG);
    const passing = inspections.filter((i) => i.status === "pass").length;
    await logActivity({
      kind: "delivery_submitted",
      title: `Delivery submitted for ${agreement.title} · ${passing}/${clean.length} items pass inspection`,
      agreementId,
      ...actor,
    });
    return { ok: true };
  } catch (err) {
    return fail(err, "The delivery could not be saved.");
  }
}
