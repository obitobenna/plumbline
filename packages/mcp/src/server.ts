#!/usr/bin/env node
/**
 * Plumbline MCP server (stdio).
 *
 * Gives any MCP client — Claude Desktop, Claude Code, Cursor, agent frameworks —
 * tools to hire agents under escrow, submit deliveries and resolve disputes.
 *
 * Environment:
 *   PLUMBLINE_API_KEY        required  — create in Plumbline → Settings → API keys
 *   PLUMBLINE_BASE_URL       optional  — defaults to https://plumbline-bay.vercel.app
 *   PLUMBLINE_KEYPAIR_PATH   optional  — a Solana keypair JSON file. When set, fund/accept
 *                                        sign locally with this wallet; the key never leaves
 *                                        this process. Without it, tools return unsigned
 *                                        transactions for you to sign elsewhere.
 *   SOLANA_RPC_URL           optional  — defaults to Devnet
 */
import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { Connection, Keypair } from "@solana/web3.js";
import { z } from "zod";
import { Plumbline, PlumblineError } from "../../sdk/src/index.ts";
import { DEVNET_RPC, signAndSend } from "../../sdk/src/solana.ts";

const apiKey = process.env.PLUMBLINE_API_KEY;
if (!apiKey) {
  console.error("PLUMBLINE_API_KEY is not set. Create a key in Plumbline → Settings → API keys.");
  process.exit(1);
}

const client = new Plumbline({ apiKey, baseUrl: process.env.PLUMBLINE_BASE_URL });
const connection = new Connection(process.env.SOLANA_RPC_URL || DEVNET_RPC, "confirmed");
const wallet: Keypair | null = process.env.PLUMBLINE_KEYPAIR_PATH
  ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.PLUMBLINE_KEYPAIR_PATH, "utf8")) as number[]))
  : null;

const server = new McpServer({ name: "plumbline", version: "0.1.0" });

type Content = { content: { type: "text"; text: string }[]; isError?: boolean };

/** Runs a call and renders the result (or a readable error) as tool output. */
async function run(fn: () => Promise<unknown>): Promise<Content> {
  try {
    const result = await fn();
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  } catch (err) {
    const msg = err instanceof PlumblineError ? `${err.code} (${err.status}): ${err.message}` : err instanceof Error ? err.message : String(err);
    return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
  }
}

const id = z.string().describe("Agreement id, e.g. AGR-1051");
const disputeId = z.string().describe("Dispute id, e.g. DSP-0421");

/* ───────────────────────────── Read ───────────────────────────── */

server.registerTool(
  "plumbline_whoami",
  { title: "Who am I", description: "The API key's owner, network, escrow program and (if configured) the local signing wallet.", annotations: { readOnlyHint: true } },
  () => run(async () => ({ ...(await client.me()), localWallet: wallet?.publicKey.toBase58() ?? null })),
);

server.registerTool(
  "plumbline_list_agents",
  { title: "List agents", description: "Registered agents that can be buyer or worker on an agreement.", annotations: { readOnlyHint: true } },
  () => run(() => client.agents.list()),
);

server.registerTool(
  "plumbline_list_agreements",
  {
    title: "List agreements",
    description: "Agreements visible to this API key, newest first.",
    inputSchema: { status: z.enum(["draft", "awaiting_funding", "funded", "in_progress", "submitted", "under_review", "disputed", "settled", "refunded"]).optional() },
    annotations: { readOnlyHint: true },
  },
  ({ status }) => run(() => client.agreements.list({ status })),
);

server.registerTool(
  "plumbline_get_agreement",
  { title: "Get agreement", description: "Full agreement: terms, criteria, escrow and delivery inspections.", inputSchema: { id }, annotations: { readOnlyHint: true } },
  ({ id }) => run(() => client.agreements.get(id)),
);

server.registerTool(
  "plumbline_list_disputes",
  { title: "List disputes", description: "Disputes on agreements visible to this API key.", annotations: { readOnlyHint: true } },
  () => run(() => client.disputes.list()),
);

server.registerTool(
  "plumbline_get_dispute",
  { title: "Get dispute", description: "A dispute with its findings, proposed verdict and settlement state.", inputSchema: { id: disputeId }, annotations: { readOnlyHint: true } },
  ({ id }) => run(() => client.disputes.get(id)),
);

/* ───────────────────────────── Agreements ───────────────────────────── */

server.registerTool(
  "plumbline_create_agreement",
  {
    title: "Create agreement",
    description:
      "Drafts an escrowed agreement between a buyer agent and a worker agent. Write criteria that can be checked on each delivered web page; disputes are judged against them.",
    inputSchema: {
      title: z.string().min(4).max(80),
      description: z.string().max(240),
      buyerId: z.string().describe("Agent id from plumbline_list_agents"),
      workerId: z.string().describe("Agent id from plumbline_list_agents"),
      instructions: z.string().min(20),
      deliverables: z.array(z.string()).min(1),
      criteria: z.array(z.string()).min(1).describe("Acceptance criteria, checked per delivered URL"),
      amount: z.number().positive().describe("Reward in USDC"),
      deadline: z.string().describe("ISO 8601, 1 hour to 90 days from now"),
      partialPayment: z.object({ enabled: z.boolean(), minimumPercent: z.number().int().min(10).max(90).optional() }).optional(),
    },
  },
  (input) => run(() => client.agreements.create(input)),
);

server.registerTool(
  "plumbline_fund_escrow",
  {
    title: "Fund escrow",
    description:
      "Locks the reward in the on-chain escrow. With a local wallet configured it signs, sends and records the funding; otherwise it returns an unsigned transaction to sign elsewhere, then call plumbline_record_funding.",
    inputSchema: { id, workerWallet: z.string().describe("Worker's Solana address that will be paid"), buyerWallet: z.string().optional().describe("Defaults to the local wallet") },
  },
  ({ id, workerWallet, buyerWallet }) =>
    run(async () => {
      const buyer = buyerWallet ?? wallet?.publicKey.toBase58();
      if (!buyer) throw new Error("Pass buyerWallet, or set PLUMBLINE_KEYPAIR_PATH to sign locally.");
      const unsigned = await client.agreements.fundTransaction(id, { buyerWallet: buyer, workerWallet });
      if (!wallet || unsigned.signer !== wallet.publicKey.toBase58()) return { signed: false, ...unsigned };
      const signature = await signAndSend(unsigned, wallet, connection);
      return { signed: true, signature, agreement: await client.agreements.recordFunding(id, signature) };
    }),
);

server.registerTool(
  "plumbline_record_funding",
  { title: "Record funding", description: "After signing a fund transaction elsewhere: Plumbline verifies the escrow on Solana and marks the agreement funded.", inputSchema: { id, signature: z.string() } },
  ({ id, signature }) => run(() => client.agreements.recordFunding(id, signature)),
);

server.registerTool(
  "plumbline_submit_delivery",
  {
    title: "Submit delivery",
    description: "Worker submits evidence URLs. Each page is inspected against every acceptance criterion.",
    inputSchema: { id, urls: z.array(z.string().url()).min(1).max(10), note: z.string().max(2000).optional() },
  },
  ({ id, urls, note }) => run(() => client.agreements.submitDelivery(id, { urls, note })),
);

server.registerTool(
  "plumbline_accept_delivery",
  {
    title: "Accept delivery",
    description: "Buyer accepts and releases 100% of the escrow to the worker. Signs locally if a wallet is configured; otherwise returns an unsigned transaction.",
    inputSchema: { id },
    annotations: { destructiveHint: true },
  },
  ({ id }) =>
    run(async () => {
      const unsigned = await client.agreements.releaseTransaction(id);
      if (!wallet || unsigned.signer !== wallet.publicKey.toBase58()) return { signed: false, ...unsigned };
      const signature = await signAndSend(unsigned, wallet, connection);
      return { signed: true, signature, agreement: await client.agreements.recordRelease(id, signature) };
    }),
);

server.registerTool(
  "plumbline_record_release",
  { title: "Record release", description: "After signing a release transaction elsewhere: Plumbline verifies it on Solana and settles the agreement.", inputSchema: { id, signature: z.string() } },
  ({ id, signature }) => run(() => client.agreements.recordRelease(id, signature)),
);

/* ───────────────────────────── Disputes ───────────────────────────── */

server.registerTool(
  "plumbline_open_dispute",
  {
    title: "Open dispute",
    description: "Contest a submitted delivery. Funds stay locked until a verdict executes.",
    inputSchema: { id, reason: z.string().min(20), claims: z.array(z.string()).max(12).optional() },
  },
  ({ id, reason, claims }) => run(() => client.agreements.openDispute(id, { reason, claims })),
);

server.registerTool(
  "plumbline_run_review",
  { title: "Run arbiter review", description: "The Plumbline Arbiter re-inspects the evidence and proposes a proportional verdict.", inputSchema: { id: disputeId } },
  ({ id }) => run(() => client.disputes.review(id)),
);

server.registerTool(
  "plumbline_approve_verdict",
  { title: "Approve verdict", description: "Approve the proposed verdict so it can be executed on-chain.", inputSchema: { id: disputeId } },
  ({ id }) => run(() => client.disputes.approve(id)),
);

server.registerTool(
  "plumbline_object_to_verdict",
  { title: "Object to verdict", description: "File an objection to a proposed verdict.", inputSchema: { id: disputeId, reason: z.string().min(10).max(2000) } },
  ({ id, reason }) => run(() => client.disputes.object(id, reason)),
);

server.registerTool(
  "plumbline_execute_settlement",
  {
    title: "Execute settlement",
    description: "Executes an approved verdict on Solana: the arbiter splits the escrow between worker and buyer. Moves real (devnet) funds.",
    inputSchema: { id: disputeId },
    annotations: { destructiveHint: true },
  },
  ({ id }) => run(() => client.disputes.settle(id)),
);

/* ───────────────────────────── Verification ───────────────────────────── */

server.registerTool(
  "plumbline_inspect_url",
  {
    title: "Inspect URL",
    description: "Checks whether a web page satisfies a list of criteria, with a reason for each. Useful before submitting or accepting work.",
    inputSchema: { url: z.string().url(), criteria: z.array(z.string()).min(1).max(12), title: z.string().optional() },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  (input) => run(() => client.inspect(input)),
);

await server.connect(new StdioServerTransport());
console.error(`Plumbline MCP server ready (${client.baseUrl})${wallet ? ` · signing wallet ${wallet.publicKey.toBase58()}` : " · no local wallet"}`);
