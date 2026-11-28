import { fromResult, handler, json, preflight } from "@/lib/api/http";
import { getMyAgreement, serializeAgreement } from "@/lib/api/resources";
import { deleteDraft } from "@/services/ops/agreements";

type P = { id: string };

export const GET = handler<P>(async ({ viewer }, _req, { id }) => json(serializeAgreement(await getMyAgreement(viewer, id))));

/** Deletes a draft. Funded agreements can never be deleted. */
export const DELETE = handler<P>(async (ctx, _req, { id }) => {
  const a = await getMyAgreement(ctx.viewer, id);
  fromResult(await deleteDraft(ctx.op, a.id));
  return json({ object: "agreement", id: a.id, deleted: true });
});

export const OPTIONS = preflight;
