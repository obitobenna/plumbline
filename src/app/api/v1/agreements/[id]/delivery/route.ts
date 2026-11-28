import { fromResult, handler, json, preflight, readJson, str, strList } from "@/lib/api/http";
import { getMyAgreement, serializeAgreement } from "@/lib/api/resources";
import { submitDelivery } from "@/services/ops/escrow";

/** Worker submits evidence URLs. Each is inspected against the criteria with Firecrawl. */
export const POST = handler<{ id: string }>(async (ctx, request, { id }) => {
  const a = await getMyAgreement(ctx.viewer, id);
  const body = await readJson(request);
  fromResult(await submitDelivery(ctx.op, a.id, str(body, "note", { max: 2000 }), strList(body, "urls", { required: true, max: 10 })));
  return json(serializeAgreement(await getMyAgreement(ctx.viewer, a.id)));
});

export const OPTIONS = preflight;
