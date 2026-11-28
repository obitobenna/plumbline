import { fromResult, handler, json, preflight } from "@/lib/api/http";
import { getMyDispute, serializeDispute } from "@/lib/api/resources";
import { approveVerdictOp } from "@/services/ops/disputes";

/** Approves the proposed verdict, moving the case to awaiting authorization. */
export const POST = handler<{ id: string }>(async (ctx, _req, { id }) => {
  const d = await getMyDispute(ctx.viewer, id);
  const r = fromResult(await approveVerdictOp(ctx.op, d.id));
  const signature = "signature" in r ? (r as { signature?: string }).signature : undefined;
  return json({ ...serializeDispute(await getMyDispute(ctx.viewer, d.id)), ...(signature ? { settlementSignature: signature } : {}) });
});

export const OPTIONS = preflight;
