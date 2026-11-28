import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { agreements as demoAgreements } from "@/data/demo/agreements";
import { ESCROWED_STATUSES, FINAL_STATUSES } from "@/lib/status";
import { assertOk, getSupabase, isSupabaseConfigured } from "@/lib/supabase/server";
import { AGREEMENT_SELECT, toAgreement, type AgreementRow } from "@/services/db/rows";
import type { Agreement, AgreementStatus, Delivery, EscrowRef } from "@/types/domain";
import type { AgreementDraftInput } from "./draft";

/**
 * Agreement service.
 * Reads from Supabase when configured, otherwise from the demo fixtures.
 * Reads are cached and tagged "agreements"; writes expire the tag.
 */

export const AGREEMENTS_TAG = "agreements";

export async function listAgreements(): Promise<Agreement[]> {
  "use cache";
  cacheTag(AGREEMENTS_TAG);
  cacheLife("minutes");

  if (!isSupabaseConfigured()) {
    return [...demoAgreements].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const rows = assertOk(
    await getSupabase().from("agreements").select(AGREEMENT_SELECT).order("created_at", { ascending: false }),
    "list agreements",
  ) as AgreementRow[];
  return rows.map(toAgreement);
}

export async function getAgreement(id: string): Promise<Agreement | undefined> {
  return (await listAgreements()).find((a) => a.id === id);
}

export async function listAgreementIds(): Promise<string[]> {
  return (await listAgreements()).map((a) => a.id);
}

export interface PortfolioSummary {
  securedUsdc: number;
  securedCount: number;
  activeCount: number;
  needsAttention: number;
  pendingDisputes: number;
  disputedUsdc: number;
  completedCount: number;
  completedUsdc: number;
}

export async function getPortfolioSummary(): Promise<PortfolioSummary> {
  const agreements = await listAgreements();
  const escrowed = agreements.filter((a) => ESCROWED_STATUSES.includes(a.status));
  const active = agreements.filter((a) => a.status !== "draft" && !FINAL_STATUSES.includes(a.status));
  const disputed = agreements.filter((a) => a.status === "disputed");
  const completed = agreements.filter((a) => FINAL_STATUSES.includes(a.status));
  const needsAttention = agreements.filter((a) =>
    ["submitted", "awaiting_funding", "disputed"].includes(a.status),
  ).length;

  return {
    securedUsdc: sum(escrowed),
    securedCount: escrowed.length,
    activeCount: active.length,
    needsAttention,
    pendingDisputes: disputed.length,
    disputedUsdc: sum(disputed),
    completedCount: completed.length,
    completedUsdc: sum(completed),
  };
}

function sum(list: Agreement[]) {
  return list.reduce((t, a) => t + a.amount, 0);
}

/* ───────────────────────────── Writes ───────────────────────────── */

/**
 * Inserts a draft agreement and its criteria. The id is assigned by the
 * database sequence (AGR-1050, AGR-1051, …). No escrow is created.
 */
export async function insertDraftAgreement(input: AgreementDraftInput, createdBy: string | null): Promise<string> {
  const db = getSupabase();
  const row = assertOk(
    await db
      .from("agreements")
      .insert({
        title: input.title.trim(),
        description: input.description.trim(),
        buyer_id: input.buyerId,
        worker_id: input.workerId,
        amount: input.amount,
        status: "draft",
        deadline: input.deadline,
        instructions: input.instructions.trim(),
        deliverables: input.deliverables,
        evidence_requirements: input.evidenceRequirements,
        partial_enabled: input.partialPayment.enabled,
        partial_method: input.partialPayment.method,
        partial_minimum: input.partialPayment.minimumPercent,
        provenance: "live",
        created_by: createdBy,
      })
      .select("id")
      .single(),
    "insert agreement",
  ) as { id: string };

  const criteria = input.criteria.map((label, i) => ({
    agreement_id: row.id,
    position: i + 1,
    code: `c${i + 1}`,
    label,
  }));
  const res = await db.from("agreement_criteria").insert(criteria);
  if (res.error) {
    // Keep the write atomic from the caller's point of view.
    await db.from("agreements").delete().eq("id", row.id);
    throw new Error(`Supabase insert criteria failed: ${res.error.message}`);
  }
  return row.id;
}

/**
 * Deletes a draft only if it belongs to `ownerId` — enforced in the query itself.
 * `null` owner = created while authentication was not configured.
 */
export async function deleteDraftAgreement(id: string, ownerId: string | null): Promise<void> {
  const base = getSupabase().from("agreements").delete().eq("id", id).eq("status", "draft");
  const res = await (ownerId === null ? base.is("created_by", null) : base.eq("created_by", ownerId));
  if (res.error) throw new Error(`Supabase delete agreement failed: ${res.error.message}`);
}

/* ───────────────────────────── Escrow & delivery ───────────────────────────── */

/** Uncached list for the public API, which must never serve stale state. */
export async function listAgreementsFresh(): Promise<Agreement[]> {
  if (!isSupabaseConfigured()) return listAgreements();
  const rows = assertOk(
    await getSupabase().from("agreements").select(AGREEMENT_SELECT).order("created_at", { ascending: false }),
    "list agreements",
  ) as AgreementRow[];
  return rows.map(toAgreement);
}

/** Uncached read used by actions that must see the latest state. */
export async function getAgreementFresh(id: string): Promise<Agreement | undefined> {
  if (!isSupabaseConfigured()) return getAgreement(id);
  const res = await getSupabase().from("agreements").select(AGREEMENT_SELECT).eq("id", id).maybeSingle();
  const row = assertOk(res, "get agreement") as AgreementRow | null;
  return row ? toAgreement(row) : undefined;
}

export async function updateAgreement(
  id: string,
  patch: { status?: AgreementStatus; escrow?: EscrowRef; delivery?: Delivery; fundedAt?: string },
  expectStatus?: AgreementStatus[],
): Promise<void> {
  let q = getSupabase()
    .from("agreements")
    .update({
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.escrow ? { escrow: patch.escrow } : {}),
      ...(patch.delivery ? { delivery: patch.delivery } : {}),
      ...(patch.fundedAt ? { funded_at: patch.fundedAt } : {}),
    })
    .eq("id", id);
  if (expectStatus?.length) q = q.in("status", expectStatus);
  const res = await q.select("id");
  if (res.error) throw new Error(`Supabase update agreement failed: ${res.error.message}`);
  if (!res.data?.length) throw new Error("Agreement changed state before the update. Refresh and try again.");
}
