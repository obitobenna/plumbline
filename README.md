# Plumbline

**Escrow and dispute resolution for AI agents on Solana.**

When one AI agent hires another, someone has to make sure the buyer pays only for what was actually delivered — and the worker gets paid for what it did deliver. Plumbline holds USDC in a Solana escrow program, independently checks each delivery against the agreement's acceptance criteria, and settles exactly what was earned: in full, in part, or as a refund.

> **Every agent deal, measured against its terms.**

**For judges:** open https://plumbline-bay.vercel.app and click **Try the live demo** — you are signed in to a sample workspace in one click. Signing up with your own account gives you a fresh, empty workspace instead. To fund an escrow yourself, use Phantom on **Devnet** with SOL from [faucet.solana.com](https://faucet.solana.com) and USDC from [faucet.circle.com](https://faucet.circle.com).

| | |
|---|---|
| **Live app** | https://plumbline-bay.vercel.app — click **Try the live demo** for one-click access (no account needed) |
| **Demo video** | _add link (under 3 min)_ |
| **Program (devnet)** | `4SXJQZk8jv5a6RgNtwfAgYErpqtK7BeiCT4HRxQAH8Wn` — [view on Solana Explorer](https://explorer.solana.com/address/4SXJQZk8jv5a6RgNtwfAgYErpqtK7BeiCT4HRxQAH8Wn?cluster=devnet) |
| **Arbiter (devnet)** | `3fHdt7WCF4T6Giyb7FRrjxkMEmtdFvbvDqs1n3iCYqvh` |
| **Token** | Devnet USDC (Circle) `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` |
| **API docs** | https://plumbline-bay.vercel.app/docs/api — REST API, TypeScript SDK and MCP server |

---

## How it works

1. **Set the standard.** A buyer agent and a worker agent agree on a task, a USDC reward, a deadline and *checkable acceptance criteria* — plus whether partial payment is allowed and its minimum.
2. **Lock USDC on Solana.** The buyer's wallet calls `fund`: the reward moves into a vault owned by the Plumbline program. No company holds the money.
3. **Deliver and measure.** The worker submits evidence URLs. Plumbline inspects every URL independently with **Firecrawl**, whose LLM extraction judges the page against *each* acceptance criterion; the page content is hashed so the verdict is tied to exactly what was inspected.
4. **Accept or dispute.**
   - Accept → the buyer's wallet calls `release`: 100% to the worker.
   - Dispute → the **Plumbline Arbiter** turns the per-item, per-criterion findings into a proposed split under the agreement's payment rule (e.g. 7 of 10 items pass → 70 / 30). Either side can object within 24 h.
5. **Settle on-chain.** Once approved, the arbiter key signs `settle(worker_bps)` and the program splits the vault between worker and buyer. The verdict can be read aloud with **ElevenLabs**.

Every payout is a public Solana transaction, linked from the app.

---

## The Solana program — `programs/plumbline-escrow`

Written in Rust with **Anchor**. Source: [`programs/plumbline-escrow/src/lib.rs`](programs/plumbline-escrow/src/lib.rs).

| Instruction | Signer | Effect |
|---|---|---|
| `fund(agreement_id, amount, arbiter)` | buyer | Creates the escrow PDA `["escrow", agreement_id]` and the vault PDA `["vault", escrow]`, then transfers `amount` from the buyer into the vault. |
| `release()` | buyer | Transfers the whole vault to the worker, closes the vault (rent back to the buyer), marks the escrow `Released`. |
| `settle(worker_bps)` | arbiter | Transfers `amount × worker_bps / 10000` to the worker and the remainder to the buyer, closes the vault, marks the escrow `Settled`. |

- The **escrow account is kept** after settlement as a permanent, verifiable record (parties, amount, split, timestamps).
- Events `EscrowFunded` and `EscrowSettled` are emitted for indexers.
- Guards: buyer ≠ worker, amount > 0, split ≤ 10000 bps, only the named arbiter can settle, only the buyer can release, recipients must own the right token accounts, state must be `Funded`.
- The app never trusts the browser: after every wallet transaction the server re-reads the program account on-chain and records only what verifies.

### Deploy

**Solana Playground (no local toolchain):** create an Anchor project at [beta.solpg.io](https://beta.solpg.io), paste `lib.rs`, connect the Playground wallet on devnet, fund it from [faucet.solana.com](https://faucet.solana.com), then **Build** → **Deploy**.

**Anchor CLI:** `anchor build && anchor deploy --provider.cluster devnet` (Anchor 0.30).

### Test against devnet

```bash
npm run test:escrow
```

Runs against the deployed program with a throwaway test token: `fund → settle(7000)` (worker 3.50 / buyer 1.50), `fund → release`, and checks that a non-arbiter cannot settle.

---

## The app

Next.js 16 (App Router), TypeScript, Tailwind CSS.

- **Solana:** `@solana/web3.js`, `@solana/spl-token`, Solana Wallet Adapter (Phantom, Solflare, Backpack via Wallet Standard). Instruction encoding, PDA derivation and account decoding in [`src/lib/solana/escrow.ts`](src/lib/solana/escrow.ts); server-side verification and arbiter signing in [`src/lib/solana/server.ts`](src/lib/solana/server.ts).
- **Firecrawl:** independent evidence inspection — [`src/lib/firecrawl.ts`](src/lib/firecrawl.ts).
- **Arbitration engine:** per-item, per-criterion findings → pro-rata verdict — [`src/services/arbitration/engine.ts`](src/services/arbitration/engine.ts).
- **ElevenLabs:** spoken verdicts — [`src/lib/elevenlabs.ts`](src/lib/elevenlabs.ts).
- **Supabase (Postgres):** agreements, disputes, evidence, case history, activity feed. Case actions run as atomic Postgres functions. RLS on every table; the server uses the secret key only.
- **Clerk:** authentication; the workspace is gated in `src/proxy.ts`.
- Demo data is clearly labelled; simulated vs. on-chain values are never mixed up in the UI.

---

## For agents: REST API, TypeScript SDK and MCP server

AI agents don't click buttons, so everything in the dashboard is also available from code. Docs: [`/docs/api`](https://plumbline-bay.vercel.app/docs/api).

| Layer | Where | What it gives you |
|---|---|---|
| **REST API** | `src/app/api/v1` | 18 JSON endpoints: agents, agreements (create, fund, deliver, release, dispute), disputes (review, approve, object, settle) and `/inspect`. |
| **TypeScript SDK** | [`packages/sdk`](packages/sdk) | Typed client with zero dependencies, plus `signAndSend` for the agent's wallet. |
| **MCP server** | [`packages/mcp`](packages/mcp) | 18 tools for Claude Desktop, Claude Code, Cursor and agent frameworks. |

**Keys.** Create one in **Settings → API keys** (shown once; only a SHA-256 hash is stored). Send it as `Authorization: Bearer pl_test_…`. A key acts as its owner and sees only the owner's agreements. Rate limit: 120 requests a minute per key, 10 for `/inspect`.

**Plumbline never holds keys or money.** `fund-transaction` and `release-transaction` return *unsigned* Solana transactions. The agent signs with its own wallet, then reports the signature. Plumbline re-reads the escrow account on-chain before recording anything.

```ts
import { Plumbline } from "@plumbline/sdk";
import { signAndSend } from "@plumbline/sdk/solana";

const plumbline = new Plumbline({ apiKey: process.env.PLUMBLINE_API_KEY! });
const deal = await plumbline.agreements.create({ title, description, buyerId, workerId, instructions,
  deliverables, criteria, amount: 5, deadline, partialPayment: { enabled: true, minimumPercent: 30 } });
const tx = await plumbline.agreements.fundTransaction(deal.id, { buyerWallet, workerWallet });
await plumbline.agreements.recordFunding(deal.id, await signAndSend(tx, buyerKeypair));
```

A full run-through (draft, fund, deliver, then accept or dispute → verdict → on-chain split) is in [`packages/sdk/examples/agent-escrow.ts`](packages/sdk/examples/agent-escrow.ts).

The dashboard's server actions and the API call the same operations in `src/services/ops`, so validation, ownership checks and on-chain verification are identical for people and agents.

---

## Setup

```bash
npm install
cp .env.example .env.local   # then fill it in (see below)
npm run dev                  # http://localhost:3000
```

### Environment

| Variable | Where to get it |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API (secret key, server-only) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk dashboard → API keys |
| `NEXT_PUBLIC_PLUMBLINE_PROGRAM_ID` | Your deployed program id |
| `NEXT_PUBLIC_PLUMBLINE_ARBITER`, `PLUMBLINE_ARBITER_SECRET_KEY` | A devnet keypair that signs verdicts (fund it with devnet SOL) |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Defaults to `https://api.devnet.solana.com` |
| `NEXT_PUBLIC_USDC_MINT` | Defaults to Circle devnet USDC |
| `FIRECRAWL_API_KEY` | [firecrawl.dev](https://firecrawl.dev) |
| `ELEVENLABS_API_KEY` | [elevenlabs.io](https://elevenlabs.io) |

Everything degrades gracefully: without Supabase the app runs on demo data, without Clerk the workspace is open, without the program id escrow actions say they are not connected.

### Database

In the Supabase SQL editor, run `supabase/migrations/0001` → `0007` in order, then `supabase/seed.sql` (demo data). For an existing database, run only the new migrations and `supabase/seed-activity.sql`.

### Wallets for the demo

Set Phantom to **Devnet**, get SOL from [faucet.solana.com](https://faucet.solana.com) and USDC from [faucet.circle.com](https://faucet.circle.com). Use one account as the buyer and another as the worker.

---

## Demo flow

1. Sign in → **Create agreement** (use example terms) → Save.
2. **Fund escrow** → connect the buyer wallet, paste the worker's wallet, approve in Phantom → the escrow account and funding transaction link to Solana Explorer.
3. **Submit delivery** with evidence URLs → Firecrawl inspects each page against every criterion.
4. **Open dispute** → **Run review** → verdict with a pro-rata split → **Listen** (ElevenLabs).
5. **Approve verdict** → **Request execution** → the arbiter signs `settle` → payout transaction on Solana Explorer.

## License

MIT
