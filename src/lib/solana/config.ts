import { PublicKey } from "@solana/web3.js";

/**
 * Solana configuration. NEXT_PUBLIC_* values are inlined at build time, so
 * these are constants on both server and client.
 */

export const SOLANA_CLUSTER = "devnet" as const;
export const SOLANA_RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";

const programIdRaw = process.env.NEXT_PUBLIC_PLUMBLINE_PROGRAM_ID?.trim() ?? "";
const arbiterRaw = process.env.NEXT_PUBLIC_PLUMBLINE_ARBITER?.trim() ?? "";
const usdcMintRaw = process.env.NEXT_PUBLIC_USDC_MINT?.trim() || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

function toKey(v: string): PublicKey | null {
  try {
    return v ? new PublicKey(v) : null;
  } catch {
    return null;
  }
}

/** Deployed escrow program, or null until it is configured. */
export const PROGRAM_ID = toKey(programIdRaw);
/** Server wallet that signs approved verdicts. */
export const ARBITER = toKey(arbiterRaw);
/** Devnet USDC (Circle), 6 decimals. */
export const USDC_MINT = toKey(usdcMintRaw)!;
export const USDC_DECIMALS = 6;

/** On-chain escrow is usable once the program id and arbiter are configured. */
export const escrowEnabled = Boolean(PROGRAM_ID && ARBITER);

export function explorerTx(signature: string) {
  return `https://explorer.solana.com/tx/${signature}?cluster=${SOLANA_CLUSTER}`;
}

export function explorerAddress(address: string) {
  return `https://explorer.solana.com/address/${address}?cluster=${SOLANA_CLUSTER}`;
}

export function toBaseUnits(usdc: number): bigint {
  return BigInt(Math.round(usdc * 10 ** USDC_DECIMALS));
}

export function fromBaseUnits(units: bigint): number {
  return Number(units) / 10 ** USDC_DECIMALS;
}

export function shortAddress(address: string, chars = 4) {
  return address.length > chars * 2 + 1 ? `${address.slice(0, chars)}…${address.slice(-chars)}` : address;
}
