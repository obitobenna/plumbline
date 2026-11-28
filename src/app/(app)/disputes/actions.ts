"use server";

import { updateTag } from "next/cache";
import { getActor } from "@/lib/actor";
import {
  approveVerdictOp,
  executeSettlementOp,
  fileObjectionOp,
  openDisputeOp,
  runReviewOp,
  speakVerdictOp,
  type CaseActionResult,
} from "@/services/ops/disputes";

/** Session-authenticated wrappers. The logic lives in services/ops/disputes (shared with the public API). */

const SIGNED_OUT = { ok: false as const, error: "Your session has expired. Sign in again to continue." };

async function session() {
  const actor = await getActor();
  return actor ? { actor, invalidate: updateTag } : null;
}

export async function approveVerdictAction(disputeId: string): Promise<CaseActionResult> {
  const ctx = await session();
  return ctx ? approveVerdictOp(ctx, disputeId) : SIGNED_OUT;
}

export async function fileObjectionAction(disputeId: string, reason: string): Promise<CaseActionResult> {
  const ctx = await session();
  return ctx ? fileObjectionOp(ctx, disputeId, reason) : SIGNED_OUT;
}

export async function openDisputeAction(agreementId: string, reason: string, claims: string[]): Promise<CaseActionResult<{ disputeId: string }>> {
  const ctx = await session();
  return ctx ? openDisputeOp(ctx, agreementId, reason, claims) : SIGNED_OUT;
}

export async function runReviewAction(disputeId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await session();
  return ctx ? runReviewOp(ctx, disputeId) : SIGNED_OUT;
}

export async function executeSettlementAction(disputeId: string): Promise<{ ok: true; signature: string } | { ok: false; error: string }> {
  const ctx = await session();
  return ctx ? executeSettlementOp(ctx, disputeId) : SIGNED_OUT;
}

export async function speakVerdictAction(disputeId: string): Promise<{ ok: true; audio: string } | { ok: false; error: string }> {
  const ctx = await session();
  return ctx ? speakVerdictOp(ctx, disputeId) : SIGNED_OUT;
}
