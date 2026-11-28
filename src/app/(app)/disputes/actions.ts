"use server";

import { updateTag } from "next/cache";
import { getActor } from "@/lib/actor";
import { actorCanAccess, NO_ACCESS } from "@/lib/viewer";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { ACTIVITY_TAG } from "@/services/activity";
import { AGREEMENTS_TAG } from "@/services/agreements";
import { DISPUTES_TAG } from "@/services/disputes";
import { approveVerdict, CaseActionFailure, fileObjection, openDispute, type CaseActionError } from "@/services/disputes/actions";
import { elevenLabsEnabled, synthesize } from "@/lib/elevenlabs";
import { firecrawlEnabled, inspectUrl } from "@/lib/firecrawl";
import { escrowEnabled } from "@/lib/solana/config";
import { EscrowVerificationError, executeSettlement, verifyEscrow } from "@/lib/solana/server";
import { recordActivity } from "@/services/activity";
import { getAgreementFresh, updateAgreement } from "@/services/agreements";
import { canReview, reviewDelivery } from "@/services/arbitration/engine";
import { getDisputeFresh, recordSettlementExecuted, saveReview } from "@/services/disputes";

/**
 * Dispute case actions.
 * - Database configured → applied atomically and recorded in the case history.
 * - Not configured → the browser applies a local demo change instead.
 */

export type CaseActionResult<T = object> =
  | ({ ok: true; mode: "database" } & T)
  | { ok: true; mode: "local" }
  | { ok: false; error: string };

const MESSAGES: Record<CaseActionError, string> = {
  dispute_not_found: "This dispute no longer exists.",
  verdict_not_approvable: "This verdict can no longer be approved. Someone may have acted on it already. Refresh to see the latest state.",
  verdict_has_objection: "An objection has been filed, so this verdict cannot be approved until it is re-reviewed.",
  verdict_not_objectable: "Objections are only possible while a verdict is proposed.",
  agreement_not_found: "This agreement no longer exists.",
  agreement_not_disputable: "Only delivered agreements (submitted or under review) can be disputed.",
  dispute_exists: "A dispute is already open on this agreement.",
  reason_too_short: "Please give a more detailed reason.",
  unknown: "The action could not be completed. Nothing was changed.",
};

function failure(err: unknown): { ok: false; error: string } {
  if (err instanceof CaseActionFailure) {
    if (err.code === "unknown") console.error(err);
    return { ok: false, error: MESSAGES[err.code] };
  }
  console.error(err);
  return { ok: false, error: MESSAGES.unknown };
}

const SIGNED_OUT = { ok: false as const, error: "Your session has expired. Sign in again to continue." };

export async function approveVerdictAction(disputeId: string): Promise<CaseActionResult> {
  const actor = await getActor();
  if (!actor) return SIGNED_OUT;
  if (!isSupabaseConfigured()) return { ok: true, mode: "local" };
  if (!(await canActOnDispute(disputeId, actor.userId))) return NO_ACCESS;
  try {
    await approveVerdict(disputeId, actor);
    updateTag(DISPUTES_TAG);
    updateTag(ACTIVITY_TAG);
    return { ok: true, mode: "database" };
  } catch (err) {
    return failure(err);
  }
}

export async function fileObjectionAction(disputeId: string, reason: string): Promise<CaseActionResult> {
  const actor = await getActor();
  if (!actor) return SIGNED_OUT;
  const text = reason.trim();
  if (text.length < 10) return { ok: false, error: "Explain your objection in at least 10 characters." };
  if (text.length > 2000) return { ok: false, error: "Keep the objection under 2,000 characters." };
  if (!isSupabaseConfigured()) return { ok: true, mode: "local" };
  if (!(await canActOnDispute(disputeId, actor.userId))) return NO_ACCESS;
  try {
    await fileObjection(disputeId, text, actor);
    updateTag(DISPUTES_TAG);
    updateTag(ACTIVITY_TAG);
    return { ok: true, mode: "database" };
  } catch (err) {
    return failure(err);
  }
}

export async function openDisputeAction(
  agreementId: string,
  reason: string,
  claims: string[],
): Promise<CaseActionResult<{ disputeId: string }>> {
  const actor = await getActor();
  if (!actor) return SIGNED_OUT;
  const text = reason.trim();
  if (text.length < 20) return { ok: false, error: "Describe the problem in at least 20 characters." };
  const cleanClaims = claims.map((c) => c.trim()).filter(Boolean).slice(0, 12);
  if (!isSupabaseConfigured()) return { ok: true, mode: "local" };
  const target = await getAgreementFresh(agreementId);
  if (target && !actorCanAccess(target, actor.userId)) return NO_ACCESS;
  try {
    const disputeId = await openDispute(agreementId, text, cleanClaims, actor);
    updateTag(DISPUTES_TAG);
    updateTag(AGREEMENTS_TAG);
    updateTag(ACTIVITY_TAG);
    return { ok: true, mode: "database", disputeId };
  } catch (err) {
    return failure(err);
  }
}

async function logActivity(e: Parameters<typeof recordActivity>[0]) {
  try {
    await recordActivity(e);
    updateTag(ACTIVITY_TAG);
  } catch (err) {
    console.error(err);
  }
}

/** Runs the Plumbline Arbiter on the delivery: Firecrawl evidence → findings → proposed verdict. */
export async function runReviewAction(disputeId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const actor = await getActor();
  if (!actor) return SIGNED_OUT;
  if (!isSupabaseConfigured()) return { ok: false, error: "Reviews need the database to be configured." };
  try {
    const dispute = await getDisputeFresh(disputeId);
    if (!dispute) return { ok: false, error: MESSAGES.dispute_not_found };
    const agreement = await getAgreementFresh(dispute.agreementId);
    if (!agreement) return { ok: false, error: MESSAGES.agreement_not_found };
    if (!actorCanAccess(agreement, actor.userId)) return NO_ACCESS;
    if (!canReview(dispute, agreement)) {
      return { ok: false, error: "A review needs a submitted delivery and a dispute that has no verdict yet." };
    }
    let delivery = agreement.delivery!;
    // Re-inspect anything that could not be checked at submission time.
    if (firecrawlEnabled() && delivery.inspections.some((i) => i.status === "skipped" || i.status === "error")) {
      const context = { title: agreement.title, instructions: agreement.instructions, criteria: agreement.criteria.map((c) => c.label) };
      const inspections = await Promise.all(
        delivery.inspections.map((i) => (i.status === "skipped" || i.status === "error" ? inspectUrl(i.url, context) : i)),
      );
      delivery = { ...delivery, inspections };
      await updateAgreement(agreement.id, { delivery });
    }
    const review = reviewDelivery(agreement, delivery, new Date().toISOString());
    await saveReview(disputeId, review, actor);
    updateTag(DISPUTES_TAG);
    updateTag(AGREEMENTS_TAG);
    await logActivity({
      kind: "verdict_proposed",
      title: `Verdict proposed on ${disputeId} — ${review.verdict.workerPercent}% to worker`,
      disputeId,
      agreementId: agreement.id,
      amount: agreement.amount,
      ...actor,
    });
    return { ok: true };
  } catch (err) {
    console.error(err);
    return { ok: false, error: err instanceof Error && err.message.includes("changed state") ? err.message : MESSAGES.unknown };
  }
}

/** Executes an approved verdict on Solana: the arbiter signs settle(worker_bps). */
export async function executeSettlementAction(disputeId: string): Promise<{ ok: true; signature: string } | { ok: false; error: string }> {
  const actor = await getActor();
  if (!actor) return SIGNED_OUT;
  if (!isSupabaseConfigured() || !escrowEnabled) return { ok: false, error: "On-chain settlement is not configured in this deployment." };
  try {
    const dispute = await getDisputeFresh(disputeId);
    if (!dispute?.verdict) return { ok: false, error: "This dispute has no verdict to execute." };
    if (dispute.stage !== "awaiting_authorization") return { ok: false, error: "Approve the verdict before executing the settlement." };
    const agreement = await getAgreementFresh(dispute.agreementId);
    if (agreement && !actorCanAccess(agreement, actor.userId)) return NO_ACCESS;
    if (!agreement?.escrow || agreement.escrow.provenance !== "onchain") {
      return { ok: false, error: "This agreement's escrow is a demo record, not a real Solana escrow, so there is nothing to pay out." };
    }
    const workerBps = Math.round(dispute.verdict.workerPercent * 100);
    const escrow = await verifyEscrow(agreement.id, { amountUsdc: agreement.amount, state: "funded" });
    const signature = await executeSettlement(escrow, workerBps);
    await verifyEscrow(agreement.id, { amountUsdc: agreement.amount, state: "settled" });

    await recordSettlementExecuted(disputeId, { signature, workerBps, ...actor });
    await updateAgreement(agreement.id, {
      status: workerBps === 0 ? "refunded" : "settled",
      escrow: { ...agreement.escrow, payoutSignature: signature, workerBps },
    });
    updateTag(DISPUTES_TAG);
    updateTag(AGREEMENTS_TAG);
    await logActivity({
      kind: "settlement_executed",
      title: `Settlement executed on Solana — ${workerBps / 100}% to worker`,
      disputeId,
      agreementId: agreement.id,
      amount: agreement.amount,
      ...actor,
    });
    return { ok: true, signature };
  } catch (err) {
    if (err instanceof EscrowVerificationError) return { ok: false, error: err.message };
    console.error(err);
    return { ok: false, error: "The settlement transaction could not be completed. No funds moved unless a signature is shown." };
  }
}

/** Reads the verdict summary aloud with ElevenLabs. Returns an mp3 data URL. */
export async function speakVerdictAction(disputeId: string): Promise<{ ok: true; audio: string } | { ok: false; error: string }> {
  const actor = await getActor();
  if (!actor) return SIGNED_OUT;
  if (!elevenLabsEnabled()) return { ok: false, error: "Spoken verdicts need an ElevenLabs API key (ELEVENLABS_API_KEY)." };
  try {
    const dispute = await getDisputeFresh(disputeId);
    if (!dispute?.verdict) return { ok: false, error: "This dispute has no verdict yet." };
    if (!(await canActOnDispute(disputeId, actor.userId))) return NO_ACCESS;
    const v = dispute.verdict;
    const text = [
      `Plumbline verdict for case ${dispute.id.replace("DSP-", "D S P ")}.`,
      v.state === "final" ? "This verdict is final." : "This is a proposed verdict, not yet final.",
      v.summary,
      `Confidence: ${Math.round(v.confidence * 100)} percent.`,
    ].join(" ");
    const audio = await synthesize(text);
    return { ok: true, audio: `data:audio/mpeg;base64,${Buffer.from(audio).toString("base64")}` };
  } catch (err) {
    console.error(err);
    return { ok: false, error: "The spoken verdict could not be generated." };
  }
}

async function canActOnDispute(disputeId: string, userId: string | null): Promise<boolean> {
  const dispute = await getDisputeFresh(disputeId);
  if (!dispute) return true; // let the action report "not found"
  const agreement = await getAgreementFresh(dispute.agreementId);
  return agreement ? actorCanAccess(agreement, userId) : false;
}
