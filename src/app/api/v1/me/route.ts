import { handler, json, preflight } from "@/lib/api/http";
import { PROGRAM_ID, ARBITER, USDC_MINT } from "@/lib/solana/config";

export const GET = handler(async ({ key, viewer }) =>
  json({
    object: "api_key",
    keyId: key.keyId,
    keyName: key.keyName,
    owner: key.ownerName,
    workspace: viewer.isDemo ? "demo" : "own",
    network: "solana-devnet",
    programId: PROGRAM_ID?.toBase58() ?? null,
    arbiter: ARBITER?.toBase58() ?? null,
    usdcMint: USDC_MINT.toBase58(),
  }),
);

export const OPTIONS = preflight;
