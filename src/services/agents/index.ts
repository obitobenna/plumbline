import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { agents as demoAgents } from "@/data/demo/agents";
import { assertOk, getSupabase, isSupabaseConfigured } from "@/lib/supabase/server";
import { listAgreements } from "@/services/agreements";
import { toAgent, type AgentRow } from "@/services/db/rows";
import type { Agent, Agreement } from "@/types/domain";

/**
 * Agent registry service.
 * Reads from Supabase when configured, otherwise from the demo fixtures.
 */

export const AGENTS_TAG = "agents";

export async function listAgents(): Promise<Agent[]> {
  "use cache";
  cacheTag(AGENTS_TAG);
  cacheLife("minutes");

  if (!isSupabaseConfigured()) return demoAgents;
  const rows = assertOk(await getSupabase().from("agents").select("*").order("name"), "list agents") as AgentRow[];
  return rows.map(toAgent);
}

export async function getAgent(id: string): Promise<Agent | undefined> {
  return (await listAgents()).find((a) => a.id === id);
}

export async function getAgentAgreements(id: string): Promise<Agreement[]> {
  return (await listAgreements()).filter((a) => a.buyerId === id || a.workerId === id);
}
