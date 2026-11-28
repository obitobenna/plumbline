/**
 * On-chain integration test for the deployed Plumbline escrow program (devnet).
 *
 *   npm run test:escrow
 *
 * Uses the arbiter wallet from .env.local as buyer + fee payer, creates a
 * throwaway test token, and runs both settlement paths against the real program:
 *   1. fund 5.00 → settle(7000)  → worker 3.50, buyer refunded 1.50
 *   2. fund 2.00 → release        → worker 2.00
 * Then checks that the arbiter is required for settle (a stranger is rejected).
 */
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotent,
  createAssociatedTokenAccountIdempotentInstruction,
  createMint,
  getAccount,
  mintTo,
} from "@solana/spl-token";
import bs58 from "bs58";
import { decodeEscrow, findEscrowAddress, fundInstruction, releaseInstruction, settleInstruction, tokenAccountOf } from "../src/lib/solana/escrow.ts";

const rpc = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
const programId = new PublicKey(process.env.NEXT_PUBLIC_PLUMBLINE_PROGRAM_ID!);
const payer = Keypair.fromSecretKey(bs58.decode(process.env.PLUMBLINE_ARBITER_SECRET_KEY!));
const connection = new Connection(rpc, "confirmed");

const ok = (m: string) => console.log("  ✓", m);
const send = (tx: Transaction, signers: Keypair[] = [payer]) => sendAndConfirmTransaction(connection, tx, signers, { commitment: "confirmed" });
const bal = async (owner: PublicKey, mint: PublicKey) => Number((await getAccount(connection, tokenAccountOf(owner, mint))).amount) / 1e6;

console.log("program:", programId.toBase58());
console.log("payer/arbiter:", payer.publicKey.toBase58(), `(${(await connection.getBalance(payer.publicKey)) / LAMPORTS_PER_SOL} SOL)`);

const mint = await createMint(connection, payer, payer.publicKey, null, 6);
await createAssociatedTokenAccountIdempotent(connection, payer, mint, payer.publicKey);
await mintTo(connection, payer, mint, tokenAccountOf(payer.publicKey, mint), payer, 10_000_000n);
ok(`test token ${mint.toBase58()} minted 10.00 to buyer`);

const run = Date.now().toString(36).toUpperCase();

// ── 1. fund → settle 70/30 ──
{
  const worker = Keypair.generate().publicKey;
  const agreementId = `TEST-${run}-S`;
  await send(new Transaction().add(fundInstruction({ programId, agreementId, buyer: payer.publicKey, worker, arbiter: payer.publicKey, mint, amount: 5_000_000n })));
  const escrowAddr = findEscrowAddress(programId, agreementId);
  const e = decodeEscrow(escrowAddr, (await connection.getAccountInfo(escrowAddr))!.data);
  if (e.state !== "funded" || e.amount !== 5_000_000n || e.agreementId !== agreementId) throw new Error("escrow decode mismatch");
  ok(`fund 5.00 → escrow ${escrowAddr.toBase58()} decoded (${e.state})`);

  // A stranger cannot settle
  const stranger = Keypair.generate();
  try {
    const tx = new Transaction().add(settleInstruction({ programId, agreementId, arbiter: stranger.publicKey, buyer: payer.publicKey, worker, mint, workerBps: 10_000 }));
    tx.feePayer = payer.publicKey;
    await send(tx, [payer, stranger]);
    throw new Error("stranger settle was accepted");
  } catch (err) {
    if (err instanceof Error && err.message === "stranger settle was accepted") throw err;
    ok("settle by a non-arbiter is rejected");
  }

  await send(
    new Transaction().add(
      createAssociatedTokenAccountIdempotentInstruction(payer.publicKey, tokenAccountOf(worker, mint), worker, mint),
      settleInstruction({ programId, agreementId, arbiter: payer.publicKey, buyer: payer.publicKey, worker, mint, workerBps: 7_000 }),
    ),
  );
  const after = decodeEscrow(escrowAddr, (await connection.getAccountInfo(escrowAddr))!.data);
  const w = await bal(worker, mint);
  if (after.state !== "settled" || after.workerBps !== 7000 || w !== 3.5) throw new Error(`settle mismatch: ${after.state} ${after.workerBps} ${w}`);
  ok(`settle(7000) → worker 3.50, state ${after.state}, buyer now ${await bal(payer.publicKey, mint)}`);
}

// ── 2. fund → release ──
{
  const worker = Keypair.generate().publicKey;
  const agreementId = `TEST-${run}-R`;
  await send(new Transaction().add(fundInstruction({ programId, agreementId, buyer: payer.publicKey, worker, arbiter: payer.publicKey, mint, amount: 2_000_000n })));
  await send(
    new Transaction().add(
      createAssociatedTokenAccountIdempotentInstruction(payer.publicKey, tokenAccountOf(worker, mint), worker, mint),
      releaseInstruction({ programId, agreementId, buyer: payer.publicKey, worker, mint }),
    ),
  );
  const addr = findEscrowAddress(programId, agreementId);
  const e = decodeEscrow(addr, (await connection.getAccountInfo(addr))!.data);
  const w = await bal(worker, mint);
  if (e.state !== "released" || w !== 2) throw new Error(`release mismatch: ${e.state} ${w}`);
  ok(`release → worker 2.00, state ${e.state}`);
}

console.log("all on-chain checks passed");
