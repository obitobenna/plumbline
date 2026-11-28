import "server-only";
import { Connection, Keypair, PublicKey, Transaction } from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction } from "@solana/spl-token";
import bs58 from "bs58";
import { ARBITER, PROGRAM_ID, SOLANA_RPC_URL, USDC_MINT, toBaseUnits } from "./config";
import { fetchEscrow, settleInstruction, tokenAccountOf, type OnchainEscrow } from "./escrow";

/**
 * Server-side Solana access: read and verify escrow state, and sign approved
 * verdicts with the arbiter key. Never trust a signature from the browser —
 * always re-read the program account before recording anything.
 */

export const connection = new Connection(SOLANA_RPC_URL, "confirmed");

function arbiterKeypair(): Keypair {
  const secret = process.env.PLUMBLINE_ARBITER_SECRET_KEY;
  if (!secret) throw new Error("PLUMBLINE_ARBITER_SECRET_KEY is not set");
  const kp = Keypair.fromSecretKey(bs58.decode(secret.trim()));
  if (ARBITER && !kp.publicKey.equals(ARBITER)) throw new Error("Arbiter secret does not match NEXT_PUBLIC_PLUMBLINE_ARBITER");
  return kp;
}

export function requireProgram(): PublicKey {
  if (!PROGRAM_ID) throw new Error("NEXT_PUBLIC_PLUMBLINE_PROGRAM_ID is not set");
  return PROGRAM_ID;
}

export class EscrowVerificationError extends Error {}

/** Reads the escrow for `agreementId` and checks it matches what we expect. */
export async function verifyEscrow(
  agreementId: string,
  expect: { amountUsdc: number; state: OnchainEscrow["state"] },
): Promise<OnchainEscrow> {
  const programId = requireProgram();
  const escrow = await fetchEscrow(connection, programId, agreementId);
  if (!escrow) throw new EscrowVerificationError("No escrow account exists on-chain for this agreement yet.");
  if (escrow.agreementId !== agreementId) throw new EscrowVerificationError("Escrow belongs to a different agreement.");
  if (escrow.mint !== USDC_MINT.toBase58()) throw new EscrowVerificationError("Escrow is not denominated in devnet USDC.");
  if (escrow.amount !== toBaseUnits(expect.amountUsdc)) throw new EscrowVerificationError("Escrowed amount does not match the agreement.");
  if (ARBITER && escrow.arbiter !== ARBITER.toBase58()) throw new EscrowVerificationError("Escrow names a different arbiter.");
  if (escrow.state !== expect.state) throw new EscrowVerificationError(`Escrow is ${escrow.state}, expected ${expect.state}.`);
  return escrow;
}

/** Waits for a browser-submitted transaction to confirm before verifying. */
export async function confirmSignature(signature: string): Promise<void> {
  const latest = await connection.getLatestBlockhash("confirmed");
  const res = await connection.confirmTransaction({ signature, ...latest }, "confirmed");
  if (res.value.err) throw new EscrowVerificationError("The transaction failed on-chain.");
}

/**
 * Executes an approved verdict: the arbiter signs `settle(workerBps)`.
 * Creates the parties' USDC accounts if they do not exist (arbiter pays).
 */
export async function executeSettlement(escrow: OnchainEscrow, workerBps: number): Promise<string> {
  const programId = requireProgram();
  const arbiter = arbiterKeypair();
  const mint = new PublicKey(escrow.mint);
  const buyer = new PublicKey(escrow.buyer);
  const worker = new PublicKey(escrow.worker);

  const tx = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(arbiter.publicKey, tokenAccountOf(worker, mint), worker, mint),
    createAssociatedTokenAccountIdempotentInstruction(arbiter.publicKey, tokenAccountOf(buyer, mint), buyer, mint),
    settleInstruction({ programId, agreementId: escrow.agreementId, arbiter: arbiter.publicKey, buyer, worker, mint, workerBps }),
  );
  const latest = await connection.getLatestBlockhash("confirmed");
  tx.feePayer = arbiter.publicKey;
  tx.recentBlockhash = latest.blockhash;
  tx.sign(arbiter);
  const signature = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false });
  const res = await connection.confirmTransaction({ signature, ...latest }, "confirmed");
  if (res.value.err) throw new Error(`Settlement transaction failed: ${JSON.stringify(res.value.err)}`);
  return signature;
}

export function arbiterAddress(): string | null {
  return ARBITER?.toBase58() ?? null;
}
