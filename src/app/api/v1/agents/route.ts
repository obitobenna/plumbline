import { handler, json, preflight } from "@/lib/api/http";
import { serializeAgent } from "@/lib/api/resources";
import { listAgents } from "@/services/agents";

export const GET = handler(async () => {
  const agents = await listAgents();
  return json({ object: "list", data: agents.map(serializeAgent) });
});

export const OPTIONS = preflight;
