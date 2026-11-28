import { handler, json, preflight } from "@/lib/api/http";
import { getMyDispute, serializeDispute } from "@/lib/api/resources";

export const GET = handler<{ id: string }>(async ({ viewer }, _req, { id }) => json(serializeDispute(await getMyDispute(viewer, id))));

export const OPTIONS = preflight;
