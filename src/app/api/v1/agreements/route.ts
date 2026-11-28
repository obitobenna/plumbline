import { ApiError, fromResult, handler, json, preflight, readJson, str, strList } from "@/lib/api/http";
import { listMyAgreements, getMyAgreement, serializeAgreement } from "@/lib/api/resources";
import { EVIDENCE_OPTIONS, isoToDeadline, type AgreementFormState } from "@/lib/agreement-form";
import { listAgents } from "@/services/agents";
import { createAgreement } from "@/services/ops/agreements";

export const GET = handler(async ({ viewer }, request) => {
  const status = new URL(request.url).searchParams.get("status");
  const list = await listMyAgreements(viewer);
  const data = (status ? list.filter((a) => a.status === status) : list).map(serializeAgreement);
  return json({ object: "list", data });
});

/** Creates a draft agreement with the same validation as the dashboard form. */
export const POST = handler(async (ctx, request) => {
  const body = await readJson(request);
  const amount = body.amount;
  if (typeof amount !== "number" && typeof amount !== "string") throw new ApiError(400, "invalid_request", "`amount` is required (USDC, e.g. 5 or \"5.00\").");
  const deadline = str(body, "deadline", { required: true });
  const deadlineMs = Date.parse(deadline);
  if (Number.isNaN(deadlineMs)) throw new ApiError(400, "invalid_request", "`deadline` must be an ISO 8601 date-time, e.g. 2026-12-01T18:00:00Z.");
  const partial = (body.partialPayment ?? {}) as { enabled?: unknown; minimumPercent?: unknown };
  const evidence = strList(body, "evidence", { max: 6 });
  const unknownEvidence = evidence.filter((e) => !EVIDENCE_OPTIONS.includes(e));
  if (unknownEvidence.length) throw new ApiError(400, "invalid_request", `Unknown evidence type: ${unknownEvidence.join(", ")}. Allowed: ${EVIDENCE_OPTIONS.join(", ")}.`);

  const state: AgreementFormState = {
    title: str(body, "title", { required: true, max: 80 }),
    description: str(body, "description", { required: true, max: 240 }),
    buyerId: str(body, "buyerId", { required: true }),
    workerId: str(body, "workerId", { required: true }),
    instructions: str(body, "instructions", { required: true, max: 4000 }),
    deliverables: strList(body, "deliverables", { required: true, max: 12 }),
    criteria: strList(body, "criteria", { required: true, max: 12 }),
    evidence: evidence.length ? evidence : ["Source URL for each item"],
    amount: String(amount),
    deadline: isoToDeadline(new Date(deadlineMs).toISOString()),
    partialEnabled: partial.enabled === true,
    partialMethod: "pro_rata",
    partialMinimum: String(partial.minimumPercent ?? 50),
  };
  const agents = new Set((await listAgents()).map((a) => a.id));
  for (const f of ["buyerId", "workerId"] as const) {
    if (!agents.has(state[f])) throw new ApiError(400, "invalid_request", `\`${f}\` is not a registered agent. List them with GET /api/v1/agents.`);
  }

  const r = fromResult(await createAgreement(ctx.op, state));
  if (r.mode !== "database") throw new ApiError(503, "not_configured", "The API needs the database to be configured.");
  const created = await getMyAgreement(ctx.viewer, r.id);
  return json(serializeAgreement(created), 201);
});

export const OPTIONS = preflight;
