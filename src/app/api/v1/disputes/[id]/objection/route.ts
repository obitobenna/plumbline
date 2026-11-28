import { fromResult, handler, json, preflight, readJson, str } from "@/lib/api/http";
import { getMyDispute, serializeDispute } from "@/lib/api/resources";
import { fileObjectionOp } from "@/services/ops/disputes";

/** Files an objection to a proposed verdict (blocks approval until re-review). */
export const POST = handler<{ id: string }>(async (ctx, request, { id }) => {
  const d = await getMyDispute(ctx.viewer, id);
  fromResult(await fileObjectionOp(ctx.op, d.id, str(await readJson(request), "reason", { required: true, max: 2000 })));
  return json(serializeDispute(await getMyDispute(ctx.viewer, d.id)));
});

export const OPTIONS = preflight;
