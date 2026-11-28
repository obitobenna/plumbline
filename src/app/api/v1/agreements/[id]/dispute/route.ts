import { fromResult, handler, json, preflight, readJson, str, strList } from "@/lib/api/http";
import { getMyAgreement, getMyDispute, serializeDispute } from "@/lib/api/resources";
import { openDisputeOp } from "@/services/ops/disputes";

/** Opens a dispute on a delivered agreement. Funds stay locked until a verdict executes. */
export const POST = handler<{ id: string }>(async (ctx, request, { id }) => {
  const a = await getMyAgreement(ctx.viewer, id);
  const body = await readJson(request);
  const r = fromResult(await openDisputeOp(ctx.op, a.id, str(body, "reason", { required: true, max: 2000 }), strList(body, "claims", { max: 12 })));
  if (r.mode !== "database") return json({ error: { code: "not_configured", message: "The API needs the database." } }, 503);
  return json(serializeDispute(await getMyDispute(ctx.viewer, r.disputeId)), 201);
});

export const OPTIONS = preflight;
