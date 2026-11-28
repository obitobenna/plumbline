import {
  SYSVAR_RENT_PUBKEY,
  SystemProgram,
  TransactionInstruction,
  type Connection,
  PublicKey,
} from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";

/**
 * Client for the Plumbline escrow program (programs/plumbline-escrow).
 * Instructions are encoded exactly as Anchor expects: an 8-byte discriminator
 * (sha256("global:<name>")[..8]) followed by Borsh-encoded arguments, with
 * accounts in the order declared in the program's `#[derive(Accounts)]` structs.
 */

const DISC = {
  fund: Uint8Array.from([218, 188, 111, 221, 152, 113, 174, 7]),
  release: Uint8Array.from([253, 249, 15, 206, 28, 127, 193, 241]),
  settle: Uint8Array.from([175, 42, 185, 87, 144, 131, 102, 212]),
  escrowAccount: Uint8Array.from([31, 213, 123, 187, 186, 22, 218, 155]),
};

const te = new TextEncoder();
const td = new TextDecoder();

/* ───────────────────────────── Addresses ───────────────────────────── */

export function findEscrowAddress(programId: PublicKey, agreementId: string): PublicKey {
  return PublicKey.findProgramAddressSync([te.encode("escrow"), te.encode(agreementId)], programId)[0];
}

export function findVaultAddress(programId: PublicKey, escrow: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync([te.encode("vault"), escrow.toBytes()], programId)[0];
}

export function tokenAccountOf(owner: PublicKey, mint: PublicKey): PublicKey {
  return getAssociatedTokenAddressSync(mint, owner, true);
}

/* ───────────────────────────── Borsh helpers ───────────────────────────── */

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

const u16 = (v: number) => {
  const b = new Uint8Array(2);
  new DataView(b.buffer).setUint16(0, v, true);
  return b;
};
const u64 = (v: bigint) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, v, true);
  return b;
};
const str = (s: string) => {
  const bytes = te.encode(s);
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, bytes.length, true);
  return concat([len, bytes]);
};

const ix = (programId: PublicKey, keys: TransactionInstruction["keys"], data: Uint8Array) =>
  new TransactionInstruction({ programId, keys, data: Buffer.from(data) });

/* ───────────────────────────── Instructions ───────────────────────────── */

export interface FundParams {
  programId: PublicKey;
  agreementId: string;
  buyer: PublicKey;
  worker: PublicKey;
  arbiter: PublicKey;
  mint: PublicKey;
  amount: bigint; // base units
}

/** Buyer locks `amount` in the escrow vault. Buyer signs and pays rent. */
export function fundInstruction(p: FundParams): TransactionInstruction {
  if (new TextEncoder().encode(p.agreementId).length > 32) throw new Error("Agreement id is longer than 32 bytes");
  const escrow = findEscrowAddress(p.programId, p.agreementId);
  const vault = findVaultAddress(p.programId, escrow);
  return ix(
    p.programId,
    [
      { pubkey: p.buyer, isSigner: true, isWritable: true },
      { pubkey: p.worker, isSigner: false, isWritable: false },
      { pubkey: p.mint, isSigner: false, isWritable: false },
      { pubkey: escrow, isSigner: false, isWritable: true },
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: tokenAccountOf(p.buyer, p.mint), isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
    ],
    concat([DISC.fund, str(p.agreementId), u64(p.amount), p.arbiter.toBytes()]),
  );
}

/** Buyer accepts the delivery: everything to the worker. */
export function releaseInstruction(p: { programId: PublicKey; agreementId: string; buyer: PublicKey; worker: PublicKey; mint: PublicKey }) {
  const escrow = findEscrowAddress(p.programId, p.agreementId);
  return ix(
    p.programId,
    [
      { pubkey: p.buyer, isSigner: true, isWritable: true },
      { pubkey: escrow, isSigner: false, isWritable: true },
      { pubkey: findVaultAddress(p.programId, escrow), isSigner: false, isWritable: true },
      { pubkey: tokenAccountOf(p.worker, p.mint), isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    DISC.release,
  );
}

/** Arbiter executes a verdict: `workerBps` of the escrow to the worker, the rest refunded. */
export function settleInstruction(p: {
  programId: PublicKey;
  agreementId: string;
  arbiter: PublicKey;
  buyer: PublicKey;
  worker: PublicKey;
  mint: PublicKey;
  workerBps: number;
}) {
  if (!Number.isInteger(p.workerBps) || p.workerBps < 0 || p.workerBps > 10_000) throw new Error("workerBps must be 0–10000");
  const escrow = findEscrowAddress(p.programId, p.agreementId);
  return ix(
    p.programId,
    [
      { pubkey: p.arbiter, isSigner: true, isWritable: false },
      { pubkey: escrow, isSigner: false, isWritable: true },
      { pubkey: findVaultAddress(p.programId, escrow), isSigner: false, isWritable: true },
      { pubkey: tokenAccountOf(p.worker, p.mint), isSigner: false, isWritable: true },
      { pubkey: tokenAccountOf(p.buyer, p.mint), isSigner: false, isWritable: true },
      { pubkey: p.buyer, isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    concat([DISC.settle, u16(p.workerBps)]),
  );
}

/* ───────────────────────────── Account decoding ───────────────────────────── */

export type OnchainEscrowState = "funded" | "released" | "settled";

export interface OnchainEscrow {
  address: string;
  agreementId: string;
  buyer: string;
  worker: string;
  arbiter: string;
  mint: string;
  amount: bigint;
  state: OnchainEscrowState;
  workerBps: number;
  createdAt: number;
  settledAt: number;
}

export function decodeEscrow(address: PublicKey, data: Uint8Array): OnchainEscrow {
  if (data.length < 8 || !DISC.escrowAccount.every((b, i) => data[i] === b)) throw new Error("Not a Plumbline escrow account");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let o = 8;
  const len = view.getUint32(o, true);
  o += 4;
  const agreementId = td.decode(data.subarray(o, o + len));
  o += len;
  const key = () => {
    const k = new PublicKey(data.subarray(o, o + 32)).toBase58();
    o += 32;
    return k;
  };
  const buyer = key();
  const worker = key();
  const arbiter = key();
  const mint = key();
  const amount = view.getBigUint64(o, true);
  o += 8;
  const state = (["funded", "released", "settled"] as const)[data[o]];
  o += 1;
  const workerBps = view.getUint16(o, true);
  o += 2;
  const createdAt = Number(view.getBigInt64(o, true));
  o += 8;
  const settledAt = Number(view.getBigInt64(o, true));
  return { address: address.toBase58(), agreementId, buyer, worker, arbiter, mint, amount, state, workerBps, createdAt, settledAt };
}

export async function fetchEscrow(connection: Connection, programId: PublicKey, agreementId: string): Promise<OnchainEscrow | null> {
  const address = findEscrowAddress(programId, agreementId);
  const info = await connection.getAccountInfo(address, "confirmed");
  if (!info) return null;
  if (!info.owner.equals(programId)) throw new Error("Escrow account is not owned by the Plumbline program");
  return decodeEscrow(address, info.data);
}
