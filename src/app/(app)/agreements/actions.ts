"use server";

import { updateTag } from "next/cache";
import { getActor } from "@/lib/actor";
import { ACTIVITY_TAG, recordActivity } from "@/services/activity";
import { toDraftInput, validate, type AgreementFormState, type FormErrors } from "@/lib/agreement-form";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { AGREEMENTS_TAG, deleteDraftAgreement, getAgreement, insertDraftAgreement } from "@/services/agreements";

export type CreateAgreementResult =
  | { ok: true; mode: "database"; id: string }
  | { ok: true; mode: "local" }
  | { ok: false; error: string; fieldErrors?: FormErrors };

/**
 * Saves a draft agreement.
 * - Database configured → inserts a row and returns its agreement id.
 * - Not configured → tells the browser to keep a local draft instead.
 * Validation is re-run here against the real clock; the browser is never trusted.
 */
export async function createAgreementAction(state: AgreementFormState): Promise<CreateAgreementResult> {
  const actor = await getActor();
  if (!actor) return { ok: false, error: "Your session has expired. Sign in again to save this agreement." };
  const userId = actor.userId;
  if (!isSupabaseConfigured()) return { ok: true, mode: "local" };

  const fieldErrors = validate(state, new Date().toISOString());
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, error: "Some terms are invalid. Review the highlighted fields.", fieldErrors };
  }

  try {
    const input = toDraftInput(state);
    const id = await insertDraftAgreement(input, userId);
    updateTag(AGREEMENTS_TAG);
    await logActivity({ kind: "agreement_created", title: `${input.title.trim()} drafted`, agreementId: id, amount: input.amount, ...actor });
    return { ok: true, mode: "database", id };
  } catch (err) {
    console.error(err);
    return { ok: false, error: "The agreement could not be saved to the database. Nothing was created." };
  }
}

export type DeleteDraftResult = { ok: true } | { ok: false; error: string };

/** Deletes a database draft. Only drafts can be deleted — never funded agreements. */
export async function deleteDraftAction(id: string): Promise<DeleteDraftResult> {
  const actor = await getActor();
  if (!actor) return { ok: false, error: "Sign in to delete drafts." };
  const userId = actor.userId;
  if (!isSupabaseConfigured()) return { ok: false, error: "No database is configured." };
  const agreement = await getAgreement(id);
  if (!agreement) return { ok: false, error: "Agreement not found." };
  if (agreement.status !== "draft") return { ok: false, error: "Only draft agreements can be deleted." };
  if ((agreement.createdBy ?? null) !== userId) return { ok: false, error: "You can only delete drafts you created." };
  try {
    await deleteDraftAgreement(id, userId);
    updateTag(AGREEMENTS_TAG);
    await logActivity({ kind: "agreement_deleted", title: `Draft ${agreement.title} deleted`, agreementId: id, ...actor });
    return { ok: true };
  } catch (err) {
    console.error(err);
    return { ok: false, error: "The draft could not be deleted." };
  }
}

/** The feed is secondary: a failed activity write never fails the action itself. */
async function logActivity(e: Parameters<typeof recordActivity>[0]) {
  try {
    await recordActivity(e);
    updateTag(ACTIVITY_TAG);
  } catch (err) {
    console.error(err);
  }
}
