import { handler, json, preflight, readJson } from "@/lib/api/http";
import { buildFundTransaction, getMyAgreement } from "@/lib/api/resources";

/** Returns an unsigned `fund` transaction for the buyer's wallet to sign. */
export const POST = handler<{ id: string }>(async ({ viewer }, request, { id }) => {
  const agreement = await getMyAgreement(viewer, id);
  return json(await buildFundTransaction(agreement, await readJson(request)));
});

export const OPTIONS = preflight;
