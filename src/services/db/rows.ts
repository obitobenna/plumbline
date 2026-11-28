import "server-only";
import type {
  ActivityItem,
  ActivityKind,
  Agent,
  Agreement,
  Dispute,
  Evidence,
  EvidenceType,
  Party,
  Provenance,
  TimelineEvent,
  VerificationStatus,
} from "@/types/domain";

/**
 * Database row shapes and their mapping to domain objects.
 * The only place that knows column names.
 */

export interface AgentRow {
  id: string;
  name: string;
  handle: string;
  role: Agent["role"];
  operator: string;
  description: string;
  capabilities: string[];
  wallet: string;
  hue: number;
  joined_at: string;
  last_active_at: string;
  stats: Agent["stats"];
  provenance: Provenance;
}

export interface CriterionRow {
  position: number;
  code: string;
  label: string;
}

export interface AgreementRow {
  id: string;
  title: string;
  description: string;
  buyer_id: string;
  worker_id: string;
  amount: string | number; // numeric arrives as string
  status: Agreement["status"];
  created_at: string;
  funded_at: string | null;
  deadline: string;
  instructions: string;
  deliverables: string[];
  evidence_requirements: string[];
  partial_enabled: boolean;
  partial_method: "pro_rata" | "milestone";
  partial_minimum: number;
  escrow: Agreement["escrow"] | null;
  provenance: Provenance;
  created_by?: string | null;
  delivery?: Agreement["delivery"] | null;
  agreement_criteria: CriterionRow[];
  disputes: { id: string } | { id: string }[] | null;
}

export interface ArgumentRow {
  party: Party;
  agent_id: string;
  summary: string;
  claims: string[];
  submitted_at: string;
}

export interface EvidenceRow {
  id: string;
  position: number;
  title: string;
  type: EvidenceType;
  submitted_by: Party | "pact";
  source: string;
  submitted_at: string;
  verification: VerificationStatus;
  inspected_by: string | null;
  inspection_result: string | null;
  extracted: { label: string; value: string }[] | null;
  size_label: string | null;
}

export interface EventRow {
  id: string;
  position: number;
  at: string;
  label: string;
  detail: string | null;
  actor: TimelineEvent["actor"];
  user_name?: string | null;
}

export interface ObjectionRow {
  id: string;
  reason: string;
  user_name: string;
  created_at: string;
}

export interface ActivityRow {
  id: string;
  kind: ActivityKind;
  title: string;
  agreement_id: string | null;
  dispute_id: string | null;
  amount: string | number | null;
  user_name: string | null;
  provenance: Provenance;
  created_at: string;
}

export interface DisputeRow {
  id: string;
  agreement_id: string;
  amount: string | number;
  stage: Dispute["stage"];
  opened_at: string;
  updated_at: string;
  opened_by: Party;
  reason: string;
  arbitration: Dispute["arbitration"];
  verdict: Dispute["verdict"] | null;
  settlement: Dispute["settlement"];
  provenance: Provenance;
  dispute_arguments: ArgumentRow[];
  evidence: EvidenceRow[];
  dispute_events: EventRow[];
  verdict_objections?: ObjectionRow[];
}

export const AGREEMENT_SELECT = "*, agreement_criteria(position, code, label), disputes(id)";
export const DISPUTE_SELECT =
  "*, dispute_arguments(party, agent_id, summary, claims, submitted_at), evidence(*), dispute_events(id, position, at, label, detail, actor, user_name), verdict_objections(id, reason, user_name, created_at)";

const iso = (t: string) => new Date(t).toISOString();
const undef = <T>(v: T | null): T | undefined => (v === null ? undefined : v);

export function toAgent(r: AgentRow): Agent {
  return {
    id: r.id,
    name: r.name,
    handle: r.handle,
    role: r.role,
    operator: r.operator,
    description: r.description,
    capabilities: r.capabilities,
    wallet: r.wallet,
    joinedAt: iso(r.joined_at),
    lastActiveAt: iso(r.last_active_at),
    stats: r.stats,
    hue: r.hue,
    provenance: r.provenance,
  };
}

export function toAgreement(r: AgreementRow): Agreement {
  const dispute = Array.isArray(r.disputes) ? r.disputes[0] : r.disputes;
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    buyerId: r.buyer_id,
    workerId: r.worker_id,
    amount: Number(r.amount),
    status: r.status,
    createdAt: iso(r.created_at),
    fundedAt: r.funded_at ? iso(r.funded_at) : undefined,
    deadline: iso(r.deadline),
    instructions: r.instructions,
    deliverables: r.deliverables,
    criteria: [...r.agreement_criteria]
      .sort((a, b) => a.position - b.position)
      .map((c) => ({ id: c.code, label: c.label })),
    evidenceRequirements: r.evidence_requirements,
    partialPayment: { enabled: r.partial_enabled, method: r.partial_method, minimumPercent: r.partial_minimum },
    disputeId: dispute?.id,
    escrow: undef(r.escrow),
    createdBy: r.created_by ?? undefined,
    ...(r.delivery ? { delivery: r.delivery } : {}),
    provenance: r.provenance,
  };
}

function toEvidence(r: EvidenceRow): Evidence {
  return {
    id: r.id,
    title: r.title,
    type: r.type,
    submittedBy: r.submitted_by,
    source: r.source,
    submittedAt: iso(r.submitted_at),
    verification: r.verification,
    inspectedBy: undef(r.inspected_by),
    inspectionResult: undef(r.inspection_result),
    extracted: undef(r.extracted),
    sizeLabel: undef(r.size_label),
  };
}

export function toDispute(r: DisputeRow): Dispute {
  return {
    id: r.id,
    agreementId: r.agreement_id,
    amount: Number(r.amount),
    stage: r.stage,
    openedAt: iso(r.opened_at),
    updatedAt: iso(r.updated_at),
    openedBy: r.opened_by,
    reason: r.reason,
    arguments: r.dispute_arguments
      .map((a) => ({ party: a.party, agentId: a.agent_id, summary: a.summary, claims: a.claims, submittedAt: iso(a.submitted_at) }))
      .sort((a, b) => (a.party === "buyer" ? -1 : b.party === "buyer" ? 1 : 0)),
    evidence: [...r.evidence].sort((a, b) => a.position - b.position).map(toEvidence),
    arbitration: r.arbitration,
    verdict: undef(r.verdict),
    settlement: r.settlement,
    timeline: [...r.dispute_events]
      .sort((a, b) => a.position - b.position)
      .map((e) => ({
        id: e.id,
        at: iso(e.at),
        label: e.label,
        detail: undef(e.detail),
        actor: e.actor,
        ...(e.user_name ? { userName: e.user_name } : {}),
      })),
    ...(r.verdict_objections && r.verdict_objections.length
      ? {
          objections: [...r.verdict_objections]
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .map((o) => ({ id: o.id, reason: o.reason, userName: o.user_name, at: iso(o.created_at) })),
        }
      : {}),
    provenance: r.provenance,
  };
}

export function toActivity(r: ActivityRow): ActivityItem {
  return {
    id: r.id,
    kind: r.kind,
    at: iso(r.created_at),
    title: r.title,
    agreementId: undef(r.agreement_id),
    disputeId: undef(r.dispute_id),
    amount: r.amount === null ? undefined : Number(r.amount),
    userName: undef(r.user_name),
    provenance: r.provenance,
  };
}
