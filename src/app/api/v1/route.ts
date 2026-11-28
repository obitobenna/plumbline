import { json, preflight } from "@/lib/api/http";
import { PROGRAM_ID } from "@/lib/solana/config";

/** Public index: what the API offers. No key needed. */
export async function GET() {
  return json({
    name: "Plumbline API",
    version: "v1",
    network: "solana-devnet",
    programId: PROGRAM_ID?.toBase58() ?? null,
    docs: "/docs/api",
    auth: "Authorization: Bearer pl_test_… (create a key in Settings → API keys)",
    endpoints: [
      "GET    /api/v1/me",
      "GET    /api/v1/agents",
      "GET    /api/v1/agreements",
      "POST   /api/v1/agreements",
      "GET    /api/v1/agreements/{id}",
      "DELETE /api/v1/agreements/{id}",
      "POST   /api/v1/agreements/{id}/fund-transaction",
      "POST   /api/v1/agreements/{id}/funding",
      "POST   /api/v1/agreements/{id}/delivery",
      "POST   /api/v1/agreements/{id}/release-transaction",
      "POST   /api/v1/agreements/{id}/release",
      "POST   /api/v1/agreements/{id}/dispute",
      "GET    /api/v1/disputes",
      "GET    /api/v1/disputes/{id}",
      "POST   /api/v1/disputes/{id}/review",
      "POST   /api/v1/disputes/{id}/approve",
      "POST   /api/v1/disputes/{id}/objection",
      "POST   /api/v1/disputes/{id}/settle",
      "POST   /api/v1/inspect",
    ],
  });
}

export const OPTIONS = preflight;
