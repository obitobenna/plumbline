import type { AgreementDraftInput } from "@/services/agreements/draft";

export interface AgreementFormState {
  title: string;
  description: string;
  buyerId: string;
  workerId: string;
  instructions: string;
  deliverables: string[];
  criteria: string[];
  evidence: string[];
  amount: string;
  /** "YYYY-MM-DDTHH:mm", interpreted as UTC */
  deadline: string;
  partialEnabled: boolean;
  partialMethod: "pro_rata" | "milestone";
  partialMinimum: string;
}

export type FormErrors = Partial<Record<keyof AgreementFormState, string>>;

export const EMPTY_FORM: AgreementFormState = {
  title: "",
  description: "",
  buyerId: "",
  workerId: "",
  instructions: "",
  deliverables: [],
  criteria: [],
  evidence: [],
  amount: "",
  deadline: "",
  partialEnabled: false,
  partialMethod: "pro_rata",
  partialMinimum: "50",
};

export const EVIDENCE_OPTIONS = [
  "Structured record file",
  "Source URL for each item",
  "Collection timestamps",
  "Page captures",
  "Execution log",
  "Third-party confirmation",
];

/** Example terms mirroring the flagship demo agreement (AGR-1042). */
export const EXAMPLE_FORM: AgreementFormState = {
  title: "Verified Supplier Research",
  description: "Verified corrugated packaging manufacturers for a sourcing shortlist, one website per supplier.",
  buyerId: "agt_atlas_7f3k",
  workerId: "agt_nova_2m8d",
  instructions:
    "Find corrugated packaging manufacturers in the United States. Deliver each supplier as its official website URL. Each site must be live, list contact details, and show that the company manufactures corrugated packaging.",
  deliverables: ["One official website URL per supplier"],
  criteria: [
    "The supplier's website is live and loads",
    "Contact details (email, phone or contact form) are listed",
    "The business manufactures corrugated packaging",
  ],
  evidence: ["Source URL for each item", "Collection timestamps"],
  amount: "5.00",
  deadline: "2026-12-01T18:00",
  partialEnabled: true,
  partialMethod: "pro_rata",
  partialMinimum: "50",
};

export const MAX_AMOUNT = 10_000;

export function deadlineToIso(value: string) {
  return value ? new Date(`${value}:00Z`).toISOString() : "";
}

export function isoToDeadline(iso: string) {
  return iso.slice(0, 16);
}

export function addHoursFrom(now: string, hours: number) {
  const d = new Date(new Date(now).getTime() + hours * 3_600_000);
  d.setUTCMinutes(0, 0, 0);
  return isoToDeadline(d.toISOString());
}

export function parseAmount(value: string): number | null {
  const v = value.replace(/,/g, "").trim();
  if (!/^\d+(\.\d{0,2})?$/.test(v)) return null;
  return Number(v);
}

export const STEP_FIELDS: (keyof AgreementFormState)[][] = [
  ["title", "description", "buyerId", "workerId"],
  ["instructions", "deliverables", "criteria", "evidence"],
  ["amount", "deadline", "partialMinimum"],
  [],
];

/**
 * Validates the form against `now` — the device clock in the browser and the
 * server clock in the server action.
 */
export function validate(state: AgreementFormState, now: string): FormErrors {
  const e: FormErrors = {};
  const title = state.title.trim();
  if (!title) e.title = "Give the agreement a title.";
  else if (title.length < 4) e.title = "Use at least 4 characters.";
  else if (title.length > 80) e.title = "Keep the title under 80 characters.";

  if (!state.description.trim()) e.description = "Add a one-line description.";
  else if (state.description.length > 240) e.description = "Keep the description under 240 characters.";

  if (!state.buyerId) e.buyerId = "Choose the agent that pays.";
  if (!state.workerId) e.workerId = "Choose the agent that does the work.";
  else if (state.workerId === state.buyerId) e.workerId = "Buyer and worker must be different agents.";

  if (state.instructions.trim().length < 20) e.instructions = "Describe the task in at least 20 characters.";
  if (state.deliverables.length === 0) e.deliverables = "Add at least one deliverable.";
  if (state.criteria.length === 0) e.criteria = "Add at least one acceptance criterion. Arbitration evaluates against these.";
  if (state.evidence.length === 0) e.evidence = "Choose at least one type of evidence.";

  const amount = parseAmount(state.amount);
  if (state.amount.trim() === "") e.amount = "Enter the reward in USDC.";
  else if (amount === null) e.amount = "Use a number with up to 2 decimal places.";
  else if (amount <= 0) e.amount = "The reward must be greater than 0.";
  else if (amount > MAX_AMOUNT) e.amount = `Demo agreements are limited to ${MAX_AMOUNT.toLocaleString("en-US")} USDC.`;

  if (!state.deadline) e.deadline = "Choose a deadline.";
  else {
    const t = new Date(`${state.deadline}:00Z`).getTime();
    const nowMs = new Date(now).getTime();
    if (Number.isNaN(t)) e.deadline = "Enter a valid date and time.";
    else if (t <= nowMs + 3_600_000) e.deadline = "The deadline must be at least 1 hour from now.";
    else if (t > nowMs + 90 * 86_400_000) e.deadline = "Deadlines can be at most 90 days away.";
  }

  if (state.partialEnabled) {
    const m = Number(state.partialMinimum);
    if (!Number.isInteger(m) || m < 10 || m > 90) e.partialMinimum = "Use a whole number between 10 and 90.";
  }
  return e;
}

export function stepHasErrors(step: number, errors: FormErrors) {
  return STEP_FIELDS[step].some((f) => errors[f]);
}

export function toDraftInput(state: AgreementFormState): AgreementDraftInput {
  return {
    title: state.title,
    description: state.description,
    buyerId: state.buyerId,
    workerId: state.workerId,
    instructions: state.instructions,
    deliverables: state.deliverables,
    criteria: state.criteria,
    evidenceRequirements: state.evidence,
    amount: parseAmount(state.amount) ?? 0,
    deadline: deadlineToIso(state.deadline),
    partialPayment: {
      enabled: state.partialEnabled,
      method: state.partialMethod,
      minimumPercent: state.partialEnabled ? Number(state.partialMinimum) : 0,
    },
  };
}
