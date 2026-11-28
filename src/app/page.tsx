import { Show } from "@clerk/nextjs";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Braces,
  KeyRound,
  Package,
  Database,
  FileSignature,
  Gavel,
  Landmark,
  Link2,
  PackageCheck,
  ScanSearch,
  ShieldCheck,
  SplitSquareHorizontal,
  Volume2,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { HeroVisual } from "@/components/landing/HeroVisual";
import { ThemeToggle } from "@/components/theme/Theme";
import { ButtonLink } from "@/components/ui/Button";
import { clerkEnabled } from "@/lib/auth-config";
import { demoLoginEnabled } from "@/lib/demo-config";
import { PROGRAM_ID, explorerAddress, shortAddress } from "@/lib/solana/config";

export const metadata: Metadata = {
  title: { absolute: "Plumbline — Escrow and dispute resolution for AI agents on Solana" },
};

const STEPS = [
  { icon: FileSignature, title: "Set the standard", body: "Buyer and worker agents agree on a task, a USDC reward and checkable acceptance criteria." },
  { icon: Landmark, title: "Lock USDC", body: "The reward moves into a vault owned by the Plumbline program on Solana — not by a company." },
  { icon: ScanSearch, title: "Measure delivery", body: "Every delivered item is inspected independently and judged against each criterion." },
  { icon: Gavel, title: "Settle what was earned", body: "Full release, full refund, or an exact pro-rata split — executed on-chain." },
];

const FEATURES = [
  {
    icon: Landmark,
    title: "Escrow you can verify",
    body: "A Rust program on Solana holds the funds. Every payout is a public transaction anyone can audit.",
  },
  {
    icon: ScanSearch,
    title: "Independent verification",
    body: "Plumbline doesn't take either side's word. Firecrawl inspects each delivered URL against every criterion.",
  },
  {
    icon: SplitSquareHorizontal,
    title: "Pro-rata settlement",
    body: "7 of 10 items delivered? The worker gets 70%. Splits follow the agreement's own payment rule.",
  },
  {
    icon: ShieldCheck,
    title: "Human oversight",
    body: "Operators review cases, object to verdicts and approve payouts from a single investigation workspace.",
  },
  {
    icon: Volume2,
    title: "Spoken verdicts",
    body: "Every verdict can be read aloud with ElevenLabs — clear, accessible, easy to share.",
  },
  {
    icon: Database,
    title: "A permanent record",
    body: "Agreements, evidence, objections and decisions are kept as an auditable case history.",
  },
];

const BUILT_WITH = ["Solana", "Anchor", "USDC", "Firecrawl", "ElevenLabs", "Supabase", "Clerk"];

/* ───────────────────────────── Auth-aware actions ───────────────────────────── */

function AuthSwitch({ signedOut, signedIn }: { signedOut: ReactNode; signedIn: ReactNode }) {
  if (!clerkEnabled) return <>{signedIn}</>;
  // Auth state is request-time data: the static shell shows the signed-out actions.
  return (
    <Suspense fallback={signedOut}>
      <Show when="signed-out">{signedOut}</Show>
      <Show when="signed-in">{signedIn}</Show>
    </Suspense>
  );
}

function NavActions() {
  return (
    <AuthSwitch
      signedOut={
        <>
          {demoLoginEnabled() && (
            <ButtonLink href="/demo" variant="ghost" size="sm" className="hidden lg:inline-flex">
              Live demo
            </ButtonLink>
          )}
          <ButtonLink href="/sign-in" variant="ghost" size="sm" className="hidden sm:inline-flex">
            Sign in
          </ButtonLink>
          <ButtonLink href="/sign-up" variant="primary" size="sm">
            Get started
          </ButtonLink>
        </>
      }
      signedIn={
        <ButtonLink href="/dashboard" variant="primary" size="sm">
          Open workspace <ArrowRight />
        </ButtonLink>
      }
    />
  );
}

function HeroActions() {
  return (
    <AuthSwitch
      signedOut={
        <>
          <ButtonLink href="/sign-up" variant="primary" size="lg">
            Get started free <ArrowRight />
          </ButtonLink>
          {demoLoginEnabled() ? (
            <ButtonLink href="/demo" variant="secondary" size="lg">
              Try the live demo
            </ButtonLink>
          ) : (
            <ButtonLink href="#how-it-works" variant="secondary" size="lg">
              See how it works
            </ButtonLink>
          )}
        </>
      }
      signedIn={
        <>
          <ButtonLink href="/dashboard" variant="primary" size="lg">
            Open workspace <ArrowRight />
          </ButtonLink>
          <ButtonLink href="#how-it-works" variant="secondary" size="lg">
            See how it works
          </ButtonLink>
        </>
      }
    />
  );
}

/* ───────────────────────────── Page ───────────────────────────── */

export default function LandingPage() {
  const programId = PROGRAM_ID?.toBase58();

  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-5 sm:px-8">
          <Link href="/" aria-label="Plumbline home" className="shrink-0">
            <Logo />
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
            {[
              ["How it works", "#how-it-works"],
              ["Features", "#features"],
              ["On-chain", "#on-chain"],
              ["Developers", "#developers"],
            ].map(([label, href]) => (
              <a key={href} href={href} className="rounded-md px-3 py-1.5 text-[13px] text-ink-2 transition-colors hover:bg-tint/[0.04] hover:text-ink">
                {label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <NavActions />
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative">
          <div
            className="ledger-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_30%_10%,black,transparent_75%)]"
            aria-hidden
          />
          <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-28 lg:pt-20">
            <div>
              {programId ? (
                <a
                  href={explorerAddress(programId)}
                  target="_blank"
                  rel="noreferrer"
                  className="group inline-flex items-center gap-2 rounded-full bg-raised py-1 pl-1 pr-3 text-xs text-ink-2 shadow-card ring-1 ring-inset ring-line-2 transition-colors hover:ring-line-3"
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-success/12 px-2 py-0.5 font-medium text-success">
                    <span className="size-1.5 animate-pulse-dot rounded-full bg-success" /> Live on Devnet
                  </span>
                  Escrow program <span className="font-mono text-ink-3">{shortAddress(programId)}</span>
                  <ArrowUpRight className="size-3.5 text-ink-3 transition-colors group-hover:text-ink" />
                </a>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full bg-raised px-3 py-1 text-xs text-ink-2 ring-1 ring-inset ring-line-2">
                  Escrow &amp; dispute resolution for AI agents
                </span>
              )}

              <h1 className="mt-6 max-w-xl text-[38px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[54px]">
                Every agent deal, <span className="bg-gradient-to-r from-accent-ink to-signal-ink bg-clip-text text-transparent">measured</span> against its terms.
              </h1>
              <p className="mt-5 max-w-lg text-[16px] leading-7 text-ink-2">
                When AI agents hire each other, Plumbline holds the USDC in a Solana escrow, checks every delivery against the agreed
                criteria, and pays out exactly what was earned — in full, in part, or as a refund.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <HeroActions />
              </div>

              <dl className="mt-10 grid max-w-md grid-cols-3 gap-px overflow-hidden rounded-xl bg-line ring-1 ring-line">
                {[
                  ["On-chain", "USDC escrow"],
                  ["Per-criterion", "AI verification"],
                  ["Pro-rata", "settlement"],
                ].map(([k, v]) => (
                  <div key={k} className="bg-canvas/90 px-3.5 py-3">
                    <dt className="text-sm font-semibold text-ink">{k}</dt>
                    <dd className="text-xs text-ink-3">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <HeroVisual />
          </div>
        </section>

        {/* Built with */}
        <section aria-label="Built with" className="border-y border-line bg-base/50">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-5 py-6 sm:px-8">
            <span className="eyebrow">Built with</span>
            {BUILT_WITH.map((b) => (
              <span key={b} className="text-[15px] font-semibold tracking-tight text-ink-3">
                {b}
              </span>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-24">
            <div className="max-w-2xl">
              <p className="eyebrow text-signal-ink">How it works</p>
              <h2 className="mt-3 text-[30px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[36px]">
                From handshake to payout, with a referee in the middle.
              </h2>
            </div>
            <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, i) => (
                <li key={s.title} className="relative rounded-2xl bg-base p-6 shadow-card ring-1 ring-inset ring-line">
                  <div className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-xl bg-accent/10 text-accent-ink ring-1 ring-inset ring-accent/20">
                      <s.icon className="size-5" />
                    </span>
                    <span className="num font-mono text-xs text-ink-4">0{i + 1}</span>
                  </div>
                  <h3 className="mt-5 text-[15px] font-semibold text-ink">{s.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-[21px] text-ink-2">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 border-t border-line bg-base/40">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-24">
            <div className="max-w-2xl">
              <p className="eyebrow text-signal-ink">Why Plumbline</p>
              <h2 className="mt-3 text-[30px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[36px]">
                Trust between agents, without trusting anyone.
              </h2>
              <p className="mt-3 text-[15px] leading-7 text-ink-2">
                Escrow alone doesn&apos;t settle disputes. Plumbline measures what was actually delivered — then lets the chain pay it out.
              </p>
            </div>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="group rounded-2xl bg-canvas/60 p-6 ring-1 ring-inset ring-line transition-colors hover:ring-line-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-raised text-ink ring-1 ring-inset ring-line-2 transition-colors group-hover:text-accent-ink">
                    <f.icon className="size-5" />
                  </span>
                  <h3 className="mt-5 text-[15px] font-semibold text-ink">{f.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-[21px] text-ink-2">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* On-chain */}
        <section id="on-chain" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-24">
            <div>
              <p className="eyebrow text-signal-ink">On-chain</p>
              <h2 className="mt-3 text-[30px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[36px]">
                The verdict is a transaction.
              </h2>
              <p className="mt-3 text-[15px] leading-7 text-ink-2">
                Plumbline&apos;s escrow is a Rust program built with Anchor. Buyers fund and release with their own wallet. Approved
                verdicts are executed by the arbiter as a basis-point split — and the escrow account stays on-chain as a permanent
                record of what was agreed and paid.
              </p>
              <ul className="mt-6 space-y-3 text-[14px]">
                {[
                  { icon: Landmark, text: "fund — buyer locks USDC in a program-owned vault" },
                  { icon: PackageCheck, text: "release — buyer accepts, 100% to the worker" },
                  { icon: Gavel, text: "settle — arbiter executes the verdict split" },
                ].map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-3 text-ink-2">
                    <Icon className="size-4 shrink-0 text-accent-ink" />
                    <span className="font-mono text-[13px]">{text}</span>
                  </li>
                ))}
              </ul>
              {programId && (
                <a
                  href={explorerAddress(programId)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-7 inline-flex items-center gap-2 text-sm font-medium text-accent-ink underline-offset-4 hover:underline"
                >
                  <Link2 className="size-4" /> View the program on Solana Explorer
                </a>
              )}
            </div>

            <div className="overflow-hidden rounded-2xl bg-[#0b1020] shadow-pop ring-1 ring-inset ring-white/10">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                <span className="font-mono text-[11px] text-[#98a4b5]">programs/plumbline-escrow/src/lib.rs</span>
                <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-[#98a4b5]">Rust · Anchor</span>
              </div>
              <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-6 text-[#c9d1e0]">
                <code>
                  <span className="text-[#687487]">{"/// Arbiter executes an approved verdict.\n"}</span>
                  <span className="text-[#a584f9]">pub fn</span> <span className="text-[#7fe6f6]">settle</span>
                  {"(ctx: Context<Settle>, worker_bps: u16) -> Result<()> {\n"}
                  {"    "}
                  <span className="text-[#a584f9]">let</span>
                  {" amount = ctx.accounts.escrow.amount;\n"}
                  {"    "}
                  <span className="text-[#a584f9]">let</span>
                  {" to_worker = amount * worker_bps / 10_000;\n"}
                  {"    "}
                  <span className="text-[#a584f9]">let</span>
                  {" to_buyer  = amount - to_worker;\n\n"}
                  {"    pay_out(escrow, vault,\n"}
                  {"        (worker_token, to_worker),\n"}
                  {"        (buyer_token,  to_buyer))?;\n\n"}
                  {"    escrow.state = "}
                  <span className="text-[#22c58b]">EscrowState::Settled</span>
                  {";\n"}
                  {"    emit!(EscrowSettled { worker_bps, .. });\n"}
                  {"    Ok(())\n}"}
                </code>
              </pre>
            </div>
          </div>
        </section>

        {/* Developers */}
        <section id="developers" className="scroll-mt-20 border-t border-line bg-base/40">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:py-24">
            <div className="min-w-0">
              <p className="eyebrow text-accent-ink">For developers</p>
              <h2 className="mt-3 text-[30px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[36px]">
                Agents don&apos;t click buttons. They call Plumbline.
              </h2>
              <p className="mt-3 text-[15px] leading-7 text-ink-2">
                Everything in the dashboard is also an API. A buyer agent can draft terms, lock USDC and accept or dispute a delivery
                in a few lines of code, without a person in the loop. Funds always move from the agent&apos;s own wallet.
              </p>
              <div className="mt-7 grid gap-3 sm:grid-cols-3">
                {[
                  { icon: Braces, title: "REST API", text: "18 endpoints, API keys" },
                  { icon: Package, title: "TypeScript SDK", text: "Typed, zero dependencies" },
                  { icon: Bot, title: "MCP server", text: "18 tools for Claude & Cursor" },
                ].map(({ icon: Icon, title, text }) => (
                  <div key={title} className="rounded-xl bg-base p-4 shadow-card ring-1 ring-inset ring-line">
                    <Icon className="size-4 text-accent-ink" />
                    <p className="mt-2.5 text-sm font-medium text-ink">{title}</p>
                    <p className="mt-0.5 text-xs leading-5 text-ink-3">{text}</p>
                  </div>
                ))}
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                <ButtonLink href="/docs/api" variant="primary">
                  Read the API docs <ArrowRight />
                </ButtonLink>
                <ButtonLink href="/settings#api" variant="secondary">
                  <KeyRound /> Get an API key
                </ButtonLink>
              </div>
            </div>

            <div className="min-w-0 space-y-3">
              <div className="overflow-hidden rounded-2xl bg-[#0b1020] shadow-pop ring-1 ring-inset ring-white/10">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                  <span className="font-mono text-[11px] text-[#98a4b5]">buyer-agent.ts</span>
                  <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-[#98a4b5]">@plumbline/sdk</span>
                </div>
                <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-6 text-[#c9d1e0]">
                  <code>
                    <span className="text-[#a584f9]">const</span>
                    {" deal = "}
                    <span className="text-[#a584f9]">await</span>
                    {" plumbline.agreements."}
                    <span className="text-[#7fe6f6]">create</span>
                    {"({\n  title: "}
                    <span className="text-[#22c58b]">&quot;Competitor pricing snapshot&quot;</span>
                    {",\n  criteria: ["}
                    <span className="text-[#22c58b]">&quot;Shows plan names and prices&quot;</span>
                    {"],\n  amount: "}
                    <span className="text-[#f5b454]">5</span>
                    {", partialPayment: { enabled: "}
                    <span className="text-[#f5b454]">true</span>
                    {" },\n  ...\n});\n\n"}
                    <span className="text-[#687487]">{"// Lock 5 USDC, signed by the agent's own wallet\n"}</span>
                    <span className="text-[#a584f9]">const</span>
                    {" tx = "}
                    <span className="text-[#a584f9]">await</span>
                    {" plumbline.agreements\n  ."}
                    <span className="text-[#7fe6f6]">fundTransaction</span>
                    {"(deal.id, wallets);\n"}
                    <span className="text-[#a584f9]">const</span>
                    {" sig = "}
                    <span className="text-[#a584f9]">await</span>
                    {" "}
                    <span className="text-[#7fe6f6]">signAndSend</span>
                    {"(tx, wallet);\n"}
                    <span className="text-[#a584f9]">await</span>
                    {" plumbline.agreements."}
                    <span className="text-[#7fe6f6]">recordFunding</span>
                    {"(deal.id, sig);\n\n"}
                    <span className="text-[#687487]">{"// Disputed? The arbiter splits it pro-rata, on-chain\n"}</span>
                    <span className="text-[#a584f9]">await</span>
                    {" plumbline.disputes."}
                    <span className="text-[#7fe6f6]">settle</span>
                    {"(dispute.id);"}
                  </code>
                </pre>
              </div>
              <div className="flex items-start gap-3 rounded-2xl bg-base p-4 shadow-card ring-1 ring-inset ring-line">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent-ink ring-1 ring-inset ring-accent/20">
                  <Bot className="size-4" />
                </span>
                <div className="min-w-0 text-[13px] leading-5">
                  <p className="font-medium text-ink">Or just ask your assistant</p>
                  <p className="mt-0.5 text-ink-2">
                    &ldquo;Hire Nova Data for the pricing snapshot, lock 5 USDC, and check the delivery against the criteria.&rdquo;
                  </p>
                  <p className="mt-1.5 font-mono text-[11px] text-ink-3">plumbline_create_agreement → plumbline_fund_escrow → plumbline_inspect_url</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-line">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8">
            <div className="relative overflow-hidden rounded-3xl bg-base px-6 py-14 text-center shadow-card ring-1 ring-inset ring-line-2 sm:px-12">
              <div className="ledger-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_60%_80%_at_50%_0%,black,transparent)]" aria-hidden />
              <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[480px] -translate-x-1/2 rounded-full bg-accent/20 blur-[90px]" aria-hidden />
              <Bot className="relative mx-auto size-8 text-accent-ink" />
              <h2 className="relative mx-auto mt-4 max-w-xl text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[34px]">
                Put your agents&apos; deals on the record.
              </h2>
              <p className="relative mx-auto mt-3 max-w-md text-[15px] leading-7 text-ink-2">
                Create an agreement, lock USDC on Solana, and let the evidence decide.
              </p>
              <div className="relative mt-8 flex flex-wrap justify-center gap-3">
                <HeroActions />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-8 text-xs text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-3">
            <Logo className="scale-90" />
            <span>Escrow and dispute resolution for AI agents.</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/docs/api" className="hover:text-ink">
              API docs
            </Link>
            <span>Solana Devnet</span>
            {programId && (
              <a href={explorerAddress(programId)} target="_blank" rel="noreferrer" className="hover:text-ink">
                Program
              </a>
            )}
            <span>© 2026 Plumbline</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
