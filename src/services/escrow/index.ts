/**
 * Escrow service — Solana USDC escrow boundary.
 *
 * NOT CONNECTED. This module defines the contract the UI depends on. No
 * transactions are created, signed or broadcast. Every call that would move
 * funds resolves to a `not_connected` result so the UI can never display a
 * fabricated confirmation.
 */

import { PROGRAM_ID, SOLANA_RPC_URL, USDC_MINT, escrowEnabled } from "@/lib/solana/config";

export type EscrowNetwork = "solana-devnet" | "solana-mainnet";

export interface EscrowConnection {
  connected: boolean;
  network: EscrowNetwork;
  programId: string | null;
  usdcMint: string;
  rpcHost: string;
  reason: string;
}

export interface EscrowActionResult {
  ok: false;
  code: "not_connected";
  message: string;
}

export const ESCROW_NETWORK: EscrowNetwork = "solana-devnet";

export function getEscrowConnection(): EscrowConnection {
  let rpcHost = "api.devnet.solana.com";
  try {
    rpcHost = new URL(SOLANA_RPC_URL).host; // host only — never show an API key
  } catch {
    /* keep default */
  }
  return {
    connected: escrowEnabled,
    network: ESCROW_NETWORK,
    programId: PROGRAM_ID?.toBase58() ?? null,
    usdcMint: USDC_MINT.toBase58(),
    rpcHost,
    reason: escrowEnabled
      ? "Escrow program deployed on Solana Devnet. Funding and release are signed by the user's wallet; verdicts by the arbiter."
      : "The escrow program id is not configured (NEXT_PUBLIC_PLUMBLINE_PROGRAM_ID).",
  };
}

const notConnected = (action: string): EscrowActionResult => ({
  ok: false,
  code: "not_connected",
  message: `${action} requires the Solana escrow program, which is not connected in this build. No funds were moved.`,
});

export async function fundEscrow(agreementId: string, amount: number): Promise<EscrowActionResult> {
  return notConnected(`Funding ${amount.toFixed(2)} USDC into escrow for ${agreementId}`);
}

export async function executeSettlement(disputeId: string): Promise<EscrowActionResult> {
  return notConnected(`Executing the settlement for ${disputeId}`);
}

export async function releaseFunds(agreementId: string): Promise<EscrowActionResult> {
  return notConnected(`Releasing funds for ${agreementId}`);
}
