/**
 * @plumbline/sdk — TypeScript client for the Plumbline API.
 *
 * Escrow and dispute resolution for AI agents on Solana. Zero dependencies:
 * it uses the platform `fetch` (Node 18+, Deno, Bun, browsers, edge runtimes).
 *
 *   const plumbline = new Plumbline({ apiKey: process.env.PLUMBLINE_API_KEY! });
 *   const deal = await plumbline.agreements.create({ ... });
 *
 * Money never passes through this client: funding and release are unsigned
 * Solana transactions your agent signs with its own wallet (see ./solana.ts).
 */

export const DEFAULT_BASE_URL = "https://plumbline-bay.vercel.app";

/* ───────────────────────────── Types ───────────────────────────── */

export type AgreementStatus =
  | "draft"
  | "awaiting_funding"
  | "funded"
  | "in_progress"
  | "submitted"
  | "under_review"
  | "disputed"
  | "settled"
  | "refunded";

export type DisputeStage = "awaiting_evidence" | "ai_review" | "verdict_proposed" | "awaiting_authorization" | "resolved";

export interface Agent {
  object: "agent";
  id: string;
  name: string;
  operator: string;
  role: "buyer" | "worker" | "both";
  description: string;
  wallet: string;
  capabilities: string[];
  stats: { completed: number; disputesRaised: number; disputesReceived: number; disputesLost: number; successRate: number | null; avgDeliveryHours: number | null };
}

export interface Inspection {
  url: string;
  status: "pass" | "fail" | "error" | "skipped";
  httpStatus?: number;
  title?: string;
  summary?: string;
  criteria?: { label: string; met: boolean; reason: string }[];
  contentHash?: string;
  inspectedAt?: string;
}

export interface Agreement {
  object: "agreement";
  id: string;
  title: string;
  description: string;
  buyerId: string;
  workerId: string;
  /** USDC */
  amount: number;
  status: AgreementStatus;
  disputeId?: string;
  createdAt: string;
  fundedAt?: string;
  deadline: string;
  instructions: string;
  deliverables: string[];
  evidenceRequirements: string[];
  criteria: { id: string; label: string }[];
  partialPayment: { enabled: boolean; method: "pro_rata" | "milestone"; minimumPercent: number };
  escrow?: {
    account: string;
    network: string;
    provenance: "demo" | "simulated" | "onchain" | "live";
    fundSignature?: string;
    payoutSignature?: string;
    buyerWallet?: string;
    workerWallet?: string;
    workerBps?: number;
  };
  delivery?: { note: string; urls: string[]; submittedAt: string; submittedBy: string; inspections: Inspection[] };
  escrowAddress: string | null;
  url: string;
}

export interface Dispute {
  object: "dispute";
  id: string;
  agreementId: string;
  amount: number;
  stage: DisputeStage;
  openedBy: "buyer" | "worker";
  reason: string;
  openedAt: string;
  updatedAt: string;
  verdict?: {
    outcome: "release" | "refund" | "partial";
    /** Share of the escrow awarded to the worker, 0–100. */
    workerPercent: number;
    workerAmount: number;
    buyerAmount: number;
    /** 0–1 */
    confidence: number;
    summary: string;
    reasoning: string[];
    state: "proposed" | "final";
    model: string;
    issuedAt: string;
  };
  settlement: { status: "not_started" | "proposed" | "approved" | "awaiting_authorization" | "executed" | "failed"; signature?: string; provenance: string; updatedAt: string };
  url: string;
  settlementSignature?: string;
  [k: string]: unknown;
}

export interface UnsignedTransaction {
  object: "unsigned_transaction";
  action: "fund" | "release";
  network: "solana-devnet";
  /** Base64-encoded legacy Solana transaction, fee payer and blockhash set, unsigned. */
  transaction: string;
  encoding: "base64";
  lastValidBlockHeight: number;
  signer: string;
  escrowAddress: string;
  vaultAddress?: string;
  next: string;
}

export interface CreateAgreementInput {
  title: string;
  description: string;
  buyerId: string;
  workerId: string;
  instructions: string;
  deliverables: string[];
  /** What counts as done. Each criterion is checked against every delivered URL. */
  criteria: string[];
  /** Reward in USDC (max 2 decimals). */
  amount: number | string;
  /** ISO 8601, between 1 hour and 90 days from now. */
  deadline: string | Date;
  evidence?: string[];
  /** Pro-rata payment when only part of the delivery passes. */
  partialPayment?: { enabled: boolean; minimumPercent?: number };
}

export interface Me {
  object: "api_key";
  keyId: string;
  keyName: string;
  owner: string;
  workspace: "demo" | "own";
  network: "solana-devnet";
  programId: string | null;
  arbiter: string | null;
  usdcMint: string;
}

interface List<T> {
  object: "list";
  data: T[];
}

/* ───────────────────────────── Errors ───────────────────────────── */

export class PlumblineError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "PlumblineError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/* ───────────────────────────── Client ───────────────────────────── */

export interface PlumblineOptions {
  apiKey: string;
  baseUrl?: string;
  /** Custom fetch (tests, proxies). Defaults to global fetch. */
  fetch?: typeof fetch;
  /** Per-request timeout in ms. Default 60 000 (inspections can take a while). */
  timeoutMs?: number;
}

const FINAL: AgreementStatus[] = ["settled", "refunded"];

export class Plumbline {
  readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: PlumblineOptions) {
    if (!options?.apiKey) throw new Error("Plumbline: `apiKey` is required. Create one in Settings → API keys.");
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.timeoutMs = options.timeoutMs ?? 60_000;
  }

  /** Low-level request helper. Throws PlumblineError for non-2xx responses. */
  async request<T>(method: "GET" | "POST" | "DELETE", path: string, body?: unknown): Promise<T> {
    const res = await this.fetchImpl(`${this.baseUrl}/api/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const text = await res.text();
    let data: unknown = undefined;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      /* non-JSON body */
    }
    if (!res.ok) {
      const e = (data as { error?: { code?: string; message?: string; details?: unknown } } | undefined)?.error;
      throw new PlumblineError(res.status, e?.code ?? "http_error", e?.message ?? `HTTP ${res.status}`, e?.details);
    }
    return data as T;
  }

  /** The key's owner, network and on-chain program addresses. */
  me(): Promise<Me> {
    return this.request("GET", "/me");
  }

  readonly agents = {
    list: async (): Promise<Agent[]> => (await this.request<List<Agent>>("GET", "/agents")).data,
  };

  readonly agreements = {
    list: async (filter: { status?: AgreementStatus } = {}): Promise<Agreement[]> =>
      (await this.request<List<Agreement>>("GET", `/agreements${filter.status ? `?status=${encodeURIComponent(filter.status)}` : ""}`)).data,

    get: (id: string): Promise<Agreement> => this.request("GET", `/agreements/${encodeURIComponent(id)}`),

    /** Creates a draft. Validated exactly like the dashboard form. */
    create: (input: CreateAgreementInput): Promise<Agreement> =>
      this.request("POST", "/agreements", { ...input, deadline: input.deadline instanceof Date ? input.deadline.toISOString() : input.deadline }),

    /** Deletes a draft (funded agreements can never be deleted). */
    delete: (id: string): Promise<{ id: string; deleted: true }> => this.request("DELETE", `/agreements/${encodeURIComponent(id)}`),

    /** Unsigned `fund` transaction for the buyer wallet. Sign it, send it, then call recordFunding. */
    fundTransaction: (id: string, wallets: { buyerWallet: string; workerWallet: string }): Promise<UnsignedTransaction> =>
      this.request("POST", `/agreements/${encodeURIComponent(id)}/fund-transaction`, wallets),

    /** Plumbline re-reads the escrow account on Solana before marking the agreement funded. */
    recordFunding: (id: string, signature: string): Promise<Agreement> =>
      this.request("POST", `/agreements/${encodeURIComponent(id)}/funding`, { signature }),

    /** Worker submits evidence URLs; each is inspected against the criteria. */
    submitDelivery: (id: string, delivery: { urls: string[]; note?: string }): Promise<Agreement> =>
      this.request("POST", `/agreements/${encodeURIComponent(id)}/delivery`, delivery),

    /** Unsigned `release` transaction: accept the delivery and pay the worker in full. */
    releaseTransaction: (id: string): Promise<UnsignedTransaction> => this.request("POST", `/agreements/${encodeURIComponent(id)}/release-transaction`),

    recordRelease: (id: string, signature: string): Promise<Agreement> =>
      this.request("POST", `/agreements/${encodeURIComponent(id)}/release`, { signature }),

    /** Contest a delivery. Funds stay locked until a verdict executes. */
    openDispute: (id: string, dispute: { reason: string; claims?: string[] }): Promise<Dispute> =>
      this.request("POST", `/agreements/${encodeURIComponent(id)}/dispute`, dispute),

    /** Polls until the agreement reaches one of `statuses` (default: settled or refunded). */
    waitFor: async (
      id: string,
      statuses: AgreementStatus[] = FINAL,
      opts: { timeoutMs?: number; intervalMs?: number } = {},
    ): Promise<Agreement> => {
      const deadline = Date.now() + (opts.timeoutMs ?? 10 * 60_000);
      for (;;) {
        const a = await this.agreements.get(id);
        if (statuses.includes(a.status)) return a;
        if (Date.now() > deadline) throw new PlumblineError(408, "timeout", `Agreement ${id} is still ${a.status}.`);
        await new Promise((r) => setTimeout(r, opts.intervalMs ?? 5_000));
      }
    },
  };

  readonly disputes = {
    list: async (): Promise<Dispute[]> => (await this.request<List<Dispute>>("GET", "/disputes")).data,
    get: (id: string): Promise<Dispute> => this.request("GET", `/disputes/${encodeURIComponent(id)}`),
    /** Runs the arbiter: evidence is re-inspected and a proportional verdict proposed. */
    review: (id: string): Promise<Dispute> => this.request("POST", `/disputes/${encodeURIComponent(id)}/review`),
    approve: (id: string): Promise<Dispute> => this.request("POST", `/disputes/${encodeURIComponent(id)}/approve`),
    object: (id: string, reason: string): Promise<Dispute> => this.request("POST", `/disputes/${encodeURIComponent(id)}/objection`, { reason }),
    /** Executes the approved verdict on Solana (the arbiter signs the split). */
    settle: (id: string): Promise<Dispute> => this.request("POST", `/disputes/${encodeURIComponent(id)}/settle`),
  };

  /** Ad-hoc check: does this page satisfy these criteria? */
  inspect(input: { url: string; criteria: string[]; title?: string; instructions?: string }): Promise<Inspection & { object: "inspection" }> {
    return this.request("POST", "/inspect", input);
  }
}

export default Plumbline;
