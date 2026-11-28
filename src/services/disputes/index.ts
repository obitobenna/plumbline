import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { disputes as demoDisputes } from "@/data/demo/disputes";
import { assertOk, getSupabase, isSupabaseConfigured } from "@/lib/supabase/server";
import { DISPUTE_SELECT, toDispute, type DisputeRow } from "@/services/db/rows";
import type { Dispute, DisputeStage } from "@/types/domain";

/**
 * Dispute service — case history.
 * Reads from Supabase when configured, otherwise from the demo fixtures.
 */

export const DISPUTES_TAG = "disputes";

export async function listDisputes(): Promise<Dispute[]> {
  "use cache";
  cacheTag(DISPUTES_TAG);
  cacheLife("minutes");

  if (!isSupabaseConfigured()) {
    return [...demoDisputes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  const rows = assertOk(
    await getSupabase().from("disputes").select(DISPUTE_SELECT).order("updated_at", { ascending: false }),
    "list disputes",
  ) as DisputeRow[];
  return rows.map(toDispute);
}

export async function getDispute(id: string): Promise<Dispute | undefined> {
  return (await listDisputes()).find((d) => d.id.toLowerCase() === id.toLowerCase());
}

export async function listDisputeIds(): Promise<string[]> {
  return (await listDisputes()).map((d) => d.id);
}

export interface DisputeSummary {
  open: number;
  inReview: number;
  awaitingEvidence: number;
  resolved: number;
  disputedUsdc: number;
}

const OPEN_STAGES: DisputeStage[] = ["awaiting_evidence", "ai_review", "verdict_proposed", "awaiting_authorization"];

export async function getDisputeSummary(): Promise<DisputeSummary> {
  const disputes = await listDisputes();
  const open = disputes.filter((d) => OPEN_STAGES.includes(d.stage));
  return {
    open: open.length,
    inReview: disputes.filter((d) => d.stage === "ai_review").length,
    awaitingEvidence: disputes.filter((d) => d.stage === "awaiting_evidence").length,
    resolved: disputes.filter((d) => d.stage === "resolved").length,
    disputedUsdc: open.reduce((t, d) => t + d.amount, 0),
  };
}

/** Uncached list for the public API, which must never serve stale state. */
export async function listDisputesFresh(): Promise<Dispute[]> {
  if (!isSupabaseConfigured()) return listDisputes();
  const rows = assertOk(
    await getSupabase().from("disputes").select(DISPUTE_SELECT).order("updated_at", { ascending: false }),
    "list disputes",
  ) as DisputeRow[];
  return rows.map(toDispute);
}

/** Uncached read used by actions that must see the latest state. */
export async function getDisputeFresh(id: string): Promise<Dispute | undefined> {
  if (!isSupabaseConfigured()) return getDispute(id);
  const res = await getSupabase().from("disputes").select(DISPUTE_SELECT).eq("id", id).maybeSingle();
  const row = assertOk(res, "get dispute") as DisputeRow | null;
  return row ? toDispute(row) : undefined;
}

/** Records a verified on-chain settlement and closes the case. */
export async function recordSettlementExecuted(
  disputeId: string,
  p: { signature: string; userId: string | null; userName: string; workerBps: number },
): Promise<void> {
  const db = getSupabase();
  const current = await getDisputeFresh(disputeId);
  if (!current) throw new Error("Dispute not found");
  const now = new Date().toISOString();
  const settlement = {
    ...current.settlement,
    status: "executed" as const,
    provenance: "onchain" as const,
    signature: p.signature,
    updatedAt: now,
    authorizers: current.settlement.authorizers.map((a) => ({ ...a, state: "signed" as const })),
  };
  const upd = await db
    .from("disputes")
    .update({ stage: "resolved", updated_at: now, settlement, verdict: current.verdict ? { ...current.verdict, state: "final" } : null })
    .eq("id", disputeId)
    .eq("stage", "awaiting_authorization")
    .select("id");
  if (upd.error) throw new Error(`Supabase update dispute failed: ${upd.error.message}`);
  if (!upd.data?.length) throw new Error("Dispute changed state before the update.");
  const pos = Math.max(0, ...current.timeline.map((_, i) => i + 1)) + 1;
  await db.from("dispute_events").insert({
    dispute_id: disputeId,
    id: `evt-${crypto.randomUUID()}`,
    position: pos,
    at: now,
    label: "Settlement executed on Solana",
    detail: `${(p.workerBps / 100).toFixed(0)}% to worker · ${p.signature.slice(0, 10)}…`,
    actor: "operator",
    user_id: p.userId,
    user_name: p.userName,
  });
}

/** Stores a completed review: evidence, findings, verdict, and moves the case to "verdict proposed". */
export async function saveReview(
  disputeId: string,
  review: import("@/services/arbitration/engine").ReviewOutput,
  actor: { userId: string | null; userName: string },
): Promise<void> {
  const db = getSupabase();
  const current = await getDisputeFresh(disputeId);
  if (!current) throw new Error("Dispute not found");
  const now = review.verdict.issuedAt;

  const base = current.evidence.length;
  const evidenceRows = review.evidence.map((e, i) => ({
    id: `EV-${disputeId.replace("DSP-", "")}-${String(base + i + 1).padStart(2, "0")}`,
    dispute_id: disputeId,
    position: base + i + 1,
    title: e.title,
    type: e.type,
    submitted_by: e.submittedBy,
    source: e.source,
    submitted_at: e.submittedAt,
    verification: e.verification,
    inspected_by: e.inspectedBy ?? null,
    inspection_result: e.inspectionResult ?? null,
    extracted: e.extracted ?? null,
    size_label: e.sizeLabel ?? null,
  }));
  if (evidenceRows.length) {
    const ins = await db.from("evidence").insert(evidenceRows);
    if (ins.error) throw new Error(`Supabase insert evidence failed: ${ins.error.message}`);
  }
  const ids = evidenceRows.map((r) => r.id);
  const findings = review.findings.map((f) => ({ ...f, evidenceIds: ids }));

  const upd = await db
    .from("disputes")
    .update({
      stage: "verdict_proposed",
      updated_at: now,
      arbitration: { progress: 1, steps: review.steps, findings },
      verdict: review.verdict,
      settlement: {
        status: "proposed",
        provenance: "live",
        authorizers: [
          { label: "Objection window (24h)", state: "pending" },
          { label: "Escrow program authority", state: "pending" },
        ],
        updatedAt: now,
      },
    })
    .eq("id", disputeId)
    .in("stage", ["awaiting_evidence", "ai_review"])
    .select("id");
  if (upd.error) throw new Error(`Supabase update dispute failed: ${upd.error.message}`);
  if (!upd.data?.length) {
    await db.from("evidence").delete().in("id", ids);
    throw new Error("Dispute changed state before the review was saved.");
  }

  await db.from("dispute_events").insert({
    dispute_id: disputeId,
    id: `evt-${crypto.randomUUID()}`,
    position: current.timeline.length + 1,
    at: now,
    label: "Verdict proposed",
    detail: `${review.verdict.workerPercent}% to worker · ${review.findings.length} criteria evaluated`,
    actor: "pact",
    user_id: actor.userId,
    user_name: actor.userName,
  });
}
