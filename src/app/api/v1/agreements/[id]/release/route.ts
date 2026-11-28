import { fromResult, handler, json, preflight, readJson, str } from "@/lib/api/http";
import { getMyAgreement, serializeAgreement } from "@/lib/api/resources";
import { recordRelease } from "@/services/ops/escrow";

/** Records a release after verifying on Solana that the vault paid the worker. */
export const POST = handler<{ id: string }>(async (ctx, request, { id }) => {
  const a = await getMyAgreement(ctx.viewer, id);
  const signature = str(await readJson(request), "signature", { required: true });
  fromResult(await recordRelease(ctx.op, a.id, signature));
  return json(serializeAgreement(await getMyAgreement(ctx.viewer, a.id)));
});

export const OPTIONS = preflight;
