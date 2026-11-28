import { handler, json, preflight } from "@/lib/api/http";
import { listMyDisputes, serializeDispute } from "@/lib/api/resources";

export const GET = handler(async ({ viewer }) => json({ object: "list", data: (await listMyDisputes(viewer)).map(serializeDispute) }));

export const OPTIONS = preflight;
