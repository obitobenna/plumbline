"use server";

import { updateTag } from "next/cache";
import { getActor } from "@/lib/actor";
import type { AgreementFormState } from "@/lib/agreement-form";
import { createAgreement, deleteDraft, type CreateAgreementResult, type DeleteDraftResult } from "@/services/ops/agreements";

/** Session-authenticated wrappers. The logic lives in services/ops/agreements (shared with the public API). */

async function session() {
  const actor = await getActor();
  return actor ? { actor, invalidate: updateTag } : null;
}

export async function createAgreementAction(state: AgreementFormState): Promise<CreateAgreementResult> {
  const ctx = await session();
  return ctx ? createAgreement(ctx, state) : { ok: false, error: "Your session has expired. Sign in again to save this agreement." };
}

export async function deleteDraftAction(id: string): Promise<DeleteDraftResult> {
  const ctx = await session();
  return ctx ? deleteDraft(ctx, id) : { ok: false, error: "Sign in to delete drafts." };
}
