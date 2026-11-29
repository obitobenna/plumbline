import type { Connection } from "@solana/web3.js";

/**
 * Waits for a transaction by polling its status (every 400 ms) instead of a
 * websocket subscription. Public devnet websockets are slow and unreliable —
 * especially from serverless functions — while polling returns as soon as the
 * cluster reports the signature, usually within 1–2 seconds.
 */
export async function waitForSignature(connection: Connection, signature: string, timeoutMs = 45_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const { value } = await connection.getSignatureStatuses([signature], { searchTransactionHistory: true });
    const status = value[0];
    if (status?.err) throw new Error("The transaction failed on-chain.");
    if (status && (status.confirmationStatus === "confirmed" || status.confirmationStatus === "finalized")) return;
    if (Date.now() > deadline) throw new Error("The transaction was sent but not confirmed in time. Check it on Solana Explorer, then refresh.");
    await new Promise((r) => setTimeout(r, 400));
  }
}
