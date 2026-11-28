import { fromResult, handler, json, preflight } from "@/lib/api/http";
import { getMyDispute, serializeDispute } from "@/lib/api/resources";
import { runReviewOp } from "@/services/ops/disputes";

/** Runs the Plumbline Arbiter: re-inspects evidence and proposes a pro-rata verdict. */
export const POST = handler<{ id: string }>(async (ctx, _req, { id }) => {
  const d = await getMyDispute(ctx.viewer, id);
  const r = fromResult(await runReviewOp(ctx.op, d.id));
  const signature = "signature" in r ? (r as { signature?: string }).signature : undefined;
  return json({ ...serializeDispute(await getMyDispute(ctx.viewer, d.id)), ...(signature ? { settlementSignature: signature } : {}) });
});

export const OPTIONS = preflight;
