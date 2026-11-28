import "server-only";
import { getSupabase } from "@/lib/supabase/server";

/**
 * Case actions. Each is a single Postgres function (migration 0004) that
 * validates state, locks the row and writes the case history and activity
 * feed in one transaction.
 */

export interface Actor {
  userId: string | null;
  userName: string;
}

/** Stable error codes raised by the database functions. */
export type CaseActionError =
  | "dispute_not_found"
  | "verdict_not_approvable"
  | "verdict_has_objection"
  | "verdict_not_objectable"
  | "agreement_not_found"
  | "agreement_not_disputable"
  | "dispute_exists"
  | "reason_too_short"
  | "unknown";

const KNOWN: CaseActionError[] = [
  "dispute_not_found",
  "verdict_not_approvable",
  "verdict_has_objection",
  "verdict_not_objectable",
  "agreement_not_found",
  "agreement_not_disputable",
  "dispute_exists",
  "reason_too_short",
];

export class CaseActionFailure extends Error {
  constructor(public code: CaseActionError, detail: string) {
    super(detail);
  }
}

function fail(message: string): never {
  const code = KNOWN.find((k) => message.includes(k)) ?? (message.includes("check constraint") ? "reason_too_short" : "unknown");
  throw new CaseActionFailure(code, message);
}

export async function approveVerdict(disputeId: string, actor: Actor): Promise<void> {
  const { error } = await getSupabase().rpc("approve_verdict", {
    p_dispute_id: disputeId,
    p_user_id: actor.userId,
    p_user_name: actor.userName,
  });
  if (error) fail(error.message);
}

export async function fileObjection(disputeId: string, reason: string, actor: Actor): Promise<void> {
  const { error } = await getSupabase().rpc("file_objection", {
    p_dispute_id: disputeId,
    p_reason: reason,
    p_user_id: actor.userId,
    p_user_name: actor.userName,
  });
  if (error) fail(error.message);
}

export async function openDispute(agreementId: string, reason: string, claims: string[], actor: Actor): Promise<string> {
  const { data, error } = await getSupabase().rpc("open_dispute", {
    p_agreement_id: agreementId,
    p_reason: reason,
    p_claims: claims,
    p_user_id: actor.userId,
    p_user_name: actor.userName,
  });
  if (error) fail(error.message);
  return data as string;
}
