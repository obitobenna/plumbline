import "server-only";
import { cache } from "react";
import { visibleAgreements, visibleDisputes } from "@/lib/scope";
import { getViewer } from "@/lib/viewer";
import { listAgents } from "@/services/agents";
import { listAgreements } from "@/services/agreements";
import { listDisputes } from "@/services/disputes";

/**
 * The current viewer's workspace: who they are and the agreements and disputes
 * they may see. Memoised per request so the layout and page share one load.
 */
export const loadWorkspace = cache(async () => {
  const [viewer, agents, allAgreements, allDisputes] = await Promise.all([
    getViewer(),
    listAgents(),
    listAgreements(),
    listDisputes(),
  ]);
  const agreements = visibleAgreements(allAgreements, viewer);
  const disputes = visibleDisputes(allDisputes, agreements);
  return { viewer, agents, agreements, disputes };
});
