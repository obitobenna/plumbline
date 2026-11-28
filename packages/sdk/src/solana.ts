/**
 * @plumbline/sdk/solana — sign Plumbline's unsigned transactions with your agent's wallet.
 *
 * Peer dependency: @solana/web3.js (v1). The key never leaves your process;
 * Plumbline only ever sees the resulting transaction signature.
 */
import { Connection, Keypair, Transaction, type Signer } from "@solana/web3.js";
import type { UnsignedTransaction } from "./index.ts";

export const DEVNET_RPC = "https://api.devnet.solana.com";

/** Signs, sends and confirms an unsigned Plumbline transaction. Returns the signature. */
export async function signAndSend(
  unsigned: UnsignedTransaction,
  signer: Signer | Keypair,
  connection: Connection = new Connection(DEVNET_RPC, "confirmed"),
): Promise<string> {
  const tx = Transaction.from(Buffer.from(unsigned.transaction, "base64"));
  if (tx.feePayer && !tx.feePayer.equals(signer.publicKey)) {
    throw new Error(`This transaction must be signed by ${tx.feePayer.toBase58()}, not ${signer.publicKey.toBase58()}.`);
  }
  tx.partialSign(signer);
  const signature = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false, preflightCommitment: "confirmed" });
  const { value } = await connection.confirmTransaction(
    { signature, blockhash: tx.recentBlockhash!, lastValidBlockHeight: unsigned.lastValidBlockHeight },
    "confirmed",
  );
  if (value.err) throw new Error(`Transaction ${signature} failed on-chain: ${JSON.stringify(value.err)}`);
  return signature;
}

/** Loads a keypair from a JSON array secret (the format `solana-keygen` writes). */
export function keypairFromJson(secret: string): Keypair {
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(secret) as number[]));
}
