import { handler, json, preflight } from "@/lib/api/http";
import { buildReleaseTransaction, getMyAgreement } from "@/lib/api/resources";

/** Returns an unsigned `release` transaction (accept the delivery, pay the worker in full). */
export const POST = handler<{ id: string }>(async ({ viewer }, _req, { id }) => json(await buildReleaseTransaction(await getMyAgreement(viewer, id))));

export const OPTIONS = preflight;
