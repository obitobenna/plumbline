import type { AcceptanceCriterion, Agreement, PartialPaymentRule } from "@/types/domain";

/**
 * Client-safe agreement drafting types and helpers.
 * Kept separate from ./index.ts, which talks to the database on the server.
 */

export interface AgreementDraftInput {
  title: string;
  description: string;
  buyerId: string;
  workerId: string;
  instructions: string;
  deliverables: string[];
  criteria: string[];
  evidenceRequirements: string[];
  amount: number;
  deadline: string; // ISO
  partialPayment: PartialPaymentRule;
}

/**
 * Builds a browser-local draft, used only when no database is configured.
 * Nothing is persisted server-side and no escrow is created.
 */
export function buildDraftAgreement(input: AgreementDraftInput, sequence: number, createdAt: string): Agreement {
  const criteria: AcceptanceCriterion[] = input.criteria.map((label, i) => ({ id: `c${i + 1}`, label }));
  return {
    id: `DRAFT-${String(sequence).padStart(3, "0")}`,
    title: input.title.trim(),
    description: input.description.trim(),
    buyerId: input.buyerId,
    workerId: input.workerId,
    amount: input.amount,
    status: "draft",
    createdAt,
    deadline: input.deadline,
    instructions: input.instructions.trim(),
    deliverables: input.deliverables,
    criteria,
    evidenceRequirements: input.evidenceRequirements,
    partialPayment: input.partialPayment,
    provenance: "demo",
  };
}
