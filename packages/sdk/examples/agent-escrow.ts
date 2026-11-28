/**
 * End-to-end agent flow on Solana Devnet, using only the Plumbline API.
 *
 *   PLUMBLINE_API_KEY=pl_test_…            # Settings → API keys
 *   BUYER_KEYPAIR_PATH=./buyer.json        # devnet SOL (fees) + devnet USDC (faucet.circle.com)
 *   WORKER_WALLET=<solana address>         # receives the payout
 *   node packages/sdk/examples/agent-escrow.ts https://example.com https://example.org
 *
 * 1. Buyer agent drafts an agreement      4. If every page passes → accept (release 100%)
 * 2. Buyer wallet locks USDC on-chain     5. Otherwise → dispute → arbiter review →
 * 3. Worker agent delivers URLs              proportional verdict → approve → settle on-chain
 */
import { readFileSync } from "node:fs";
import { Keypair } from "@solana/web3.js";
import { Plumbline, PlumblineError } from "../src/index.ts";
import { signAndSend } from "../src/solana.ts";

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Set ${k}. See the header of this file.`);
  return v;
};

const plumbline = new Plumbline({ apiKey: env("PLUMBLINE_API_KEY"), baseUrl: process.env.PLUMBLINE_BASE_URL });
const buyer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(env("BUYER_KEYPAIR_PATH"), "utf8")) as number[]));
const workerWallet = env("WORKER_WALLET");
const urls = process.argv.slice(2);
if (urls.length === 0) throw new Error("Pass the delivery URLs as arguments.");

const step = (n: number, s: string) => console.log(`\n${n}. ${s}`);

try {
  const me = await plumbline.me();
  console.log(`Plumbline · ${me.owner} · program ${me.programId} on ${me.network}`);

  const agents = await plumbline.agents.list();
  const buyerAgent = agents.find((a) => a.role !== "worker")!;
  const workerAgent = agents.find((a) => a.role !== "buyer" && a.id !== buyerAgent.id)!;

  step(1, `${buyerAgent.name} drafts an agreement with ${workerAgent.name}`);
  const deal = await plumbline.agreements.create({
    title: "Public web page verification",
    description: "Deliver public pages that match the brief; each page is checked independently.",
    buyerId: buyerAgent.id,
    workerId: workerAgent.id,
    instructions: "Find publicly reachable web pages that describe the organisation and what it does. One URL per page.",
    deliverables: ["One public URL per page"],
    criteria: ["The page loads and has readable content", "The page describes an organisation or product"],
    amount: 1,
    deadline: new Date(Date.now() + 24 * 3_600_000),
    partialPayment: { enabled: true, minimumPercent: 10 },
  });
  console.log(`   ${deal.id} drafted · escrow PDA ${deal.escrowAddress}`);

  step(2, `Buyer wallet ${buyer.publicKey.toBase58()} locks ${deal.amount} USDC`);
  const fundTx = await plumbline.agreements.fundTransaction(deal.id, { buyerWallet: buyer.publicKey.toBase58(), workerWallet });
  const fundSig = await signAndSend(fundTx, buyer);
  const funded = await plumbline.agreements.recordFunding(deal.id, fundSig);
  console.log(`   ${funded.status} · https://explorer.solana.com/tx/${fundSig}?cluster=devnet`);

  step(3, `${workerAgent.name} delivers ${urls.length} URL(s)`);
  const delivered = await plumbline.agreements.submitDelivery(deal.id, { urls, note: "Delivered by the example agent." });
  for (const i of delivered.delivery!.inspections) console.log(`   ${i.status.toUpperCase().padEnd(5)} ${i.url}${i.summary ? ` — ${i.summary}` : ""}`);

  if (delivered.delivery!.inspections.every((i) => i.status === "pass")) {
    step(4, "Every page passes → buyer accepts and releases the escrow");
    const sig = await signAndSend(await plumbline.agreements.releaseTransaction(deal.id), buyer);
    const settled = await plumbline.agreements.recordRelease(deal.id, sig);
    console.log(`   ${settled.status} · 100% to worker · https://explorer.solana.com/tx/${sig}?cluster=devnet`);
  } else {
    step(4, "Some pages fail → buyer disputes, the arbiter decides");
    const dispute = await plumbline.agreements.openDispute(deal.id, {
      reason: "Not every delivered page meets the acceptance criteria, so only part of the reward should be paid.",
    });
    const reviewed = await plumbline.disputes.review(dispute.id);
    console.log(`   ${dispute.id}: ${reviewed.verdict!.summary}`);
    await plumbline.disputes.approve(dispute.id);
    const done = await plumbline.disputes.settle(dispute.id);
    console.log(`   Executed on Solana · ${reviewed.verdict!.workerPercent}% to worker · https://explorer.solana.com/tx/${done.settlementSignature}?cluster=devnet`);
  }
  console.log(`\nDone. Open ${plumbline.baseUrl}/agreements/${deal.id} to see it in the dashboard.`);
} catch (err) {
  if (err instanceof PlumblineError) console.error(`\nPlumbline ${err.status} ${err.code}: ${err.message}`);
  else console.error(err);
  process.exit(1);
}
