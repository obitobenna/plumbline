"use server";

import { updateTag } from "next/cache";
import { getActor } from "@/lib/actor";
import { recordFunding, recordRelease, submitDelivery, type EscrowActionResult } from "@/services/ops/escrow";

/** Session-authenticated wrappers. The logic lives in services/ops/escrow (shared with the public API). */

const EXPIRED = { ok: false as const, error: "Your session has expired. Sign in again." };

async function session() {
  const actor = await getActor();
  return actor ? { actor, invalidate: updateTag } : null;
}

export async function recordFundingAction(agreementId: string, signature: string): Promise<EscrowActionResult> {
  const ctx = await session();
  return ctx ? recordFunding(ctx, agreementId, signature) : EXPIRED;
}

export async function recordReleaseAction(agreementId: string, signature: string): Promise<EscrowActionResult> {
  const ctx = await session();
  return ctx ? recordRelease(ctx, agreementId, signature) : EXPIRED;
}

export async function submitDeliveryAction(agreementId: string, note: string, urls: string[]): Promise<EscrowActionResult> {
  const ctx = await session();
  return ctx ? submitDelivery(ctx, agreementId, note, urls) : EXPIRED;
}
