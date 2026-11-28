/** Simulates fund/release/settle against the deployed program (no SOL spent) to check instruction encoding.  npm run sim:escrow */
import { Connection, Keypair, PublicKey, Transaction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { fundInstruction, releaseInstruction, settleInstruction } from "../src/lib/solana/escrow.ts";

const c = new Connection("https://api.devnet.solana.com", "confirmed");
const programId = new PublicKey(process.env.NEXT_PUBLIC_PLUMBLINE_PROGRAM_ID!);
const info = (await c.getAccountInfo(programId))!;
const pd = (await c.getAccountInfo(new PublicKey(info.data.subarray(4, 36))))!;
const authority = new PublicKey(pd.data.subarray(13, 45)); // upgrade authority = Playground wallet (has SOL, used only as simulated fee payer)
console.log("upgrade authority:", authority.toBase58(), (await c.getBalance(authority)) / 1e9, "SOL");

const mint = new PublicKey("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");
const buyer = authority, worker = Keypair.generate().publicKey, arbiter = Keypair.generate().publicKey;
const agreementId = "SIM-" + Date.now().toString(36);

const cases = {
  fund: fundInstruction({ programId, agreementId, buyer, worker, arbiter, mint, amount: 1_000_000n }),
  release: releaseInstruction({ programId, agreementId, buyer, worker, mint }),
  settle: settleInstruction({ programId, agreementId, arbiter, buyer, worker, mint, workerBps: 7000 }),
};
for (const [name, ix] of Object.entries(cases)) {
  const { blockhash } = await c.getLatestBlockhash();
  const msg = new TransactionMessage({ payerKey: authority, recentBlockhash: blockhash, instructions: [ix] }).compileToV0Message();
  const sim = await c.simulateTransaction(new VersionedTransaction(msg), { sigVerify: false, replaceRecentBlockhash: true });
  const logs = sim.value.logs ?? [];
  const named = logs.find((l) => l.includes("Instruction: ")) ?? "(no instruction log)";
  const err = logs.find((l) => /Error|failed/i.test(l)) ?? JSON.stringify(sim.value.err);
  const unknown = logs.some((l) => /InstructionFallbackNotFound|Fallback functions are not supported/i.test(l));
  console.log(`\n${name}: ${unknown ? "✗ NOT RECOGNISED" : "✓ recognised"}\n  ${named.trim()}\n  ${err.trim().slice(0, 170)}`);
}
