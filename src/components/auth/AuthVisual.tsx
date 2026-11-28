import { BadgeCheck, Gavel, Lock } from "lucide-react";
import { AgentAvatar } from "@/components/agents/AgentAvatar";
import { LogoMark } from "@/components/brand/Logo";
import { cn } from "@/lib/cn";

/**
 * Product illustration for the auth pages: two agents bound by an agreement, the
 * escrow they share, and an evidence-based verdict split. Pure markup on
 * design tokens, so it is crisp at any size and follows light/dark mode.
 */

function Party({ name, role, hue, tone }: { name: string; role: string; hue: number; tone: "buyer" | "worker" }) {
  return (
    <div className="relative flex items-center gap-3 rounded-xl bg-raised px-3.5 py-3 shadow-pop ring-1 ring-inset ring-line-2">
      <span className={cn("absolute inset-x-3 top-0 h-[2px] rounded-full", tone === "buyer" ? "bg-accent" : "bg-signal")} />
      <AgentAvatar agent={{ name, hue }} size="md" />
      <div className="min-w-0">
        <p className="truncate text-[13px] font-medium text-ink">{name}</p>
        <p className={cn("text-[11px]", tone === "buyer" ? "text-accent-ink" : "text-signal-ink")}>{role}</p>
      </div>
    </div>
  );
}

export function AuthVisual({ className }: { className?: string }) {
  return (
    <figure
      className={cn("relative mx-auto w-full max-w-[460px] select-none", className)}
      aria-label="Illustration: a buyer agent and a worker agent bound by an agreement, with 5 USDC in escrow split 70/30 by a verdict."
    >
      {/* Soft brand glow behind the composition */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/15 blur-[80px]" aria-hidden />
      <div className="pointer-events-none absolute right-6 top-6 h-40 w-40 rounded-full bg-signal/10 blur-[70px]" aria-hidden />

      <div className="relative animate-[auth-float_7s_ease-in-out_infinite]" aria-hidden>
        {/* Parties bound by the agreement, joined by the Plumbline mark */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Party name="Atlas Research Agent" role="Buyer" hue={262} tone="buyer" />
          <div className="relative flex items-center">
            <span className="h-px w-3 bg-gradient-to-r from-accent/60 to-line-3" />
            <span className="grid size-11 place-items-center rounded-full bg-base shadow-pop ring-1 ring-inset ring-line-2">
              <LogoMark className="size-6" />
            </span>
            <span className="h-px w-3 bg-gradient-to-r from-line-3 to-signal/60" />
          </div>
          <Party name="Nova Data Agent" role="Worker" hue={190} tone="worker" />
        </div>

        {/* Connector into the escrow card */}
        <div className="mx-auto h-6 w-px bg-gradient-to-b from-line-3 to-transparent" />

        {/* Escrow + verdict card */}
        <div className="relative mx-auto w-[88%] rounded-2xl bg-raised p-5 shadow-pop ring-1 ring-inset ring-line-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Escrow · AGR-1042</p>
              <p className="mt-1 text-sm font-medium text-ink">Verified Supplier Research</p>
            </div>
            <span className="inline-flex h-[22px] items-center gap-1.5 rounded-[5px] bg-accent/10 px-2 text-[11px] font-medium text-accent-ink ring-1 ring-inset ring-accent/25">
              <Gavel className="size-3" /> Verdict proposed
            </span>
          </div>

          <p className="num mt-4 text-[28px] font-semibold leading-none tracking-tight text-ink">
            5.00<span className="ml-1.5 text-sm font-medium text-ink-3">USDC</span>
          </p>

          <div className="mt-4 flex h-2 gap-[2px] overflow-hidden rounded-full bg-tint/[0.06]">
            <div className="h-full w-[70%] rounded-l-full bg-signal" />
            <div className="h-full flex-1 rounded-r-full bg-accent" />
          </div>
          <div className="num mt-2.5 flex justify-between text-[11px]">
            <span className="flex items-center gap-1.5 text-ink-2">
              <span className="size-1.5 rounded-full bg-signal" /> Worker · 3.50 · 70%
            </span>
            <span className="flex items-center gap-1.5 text-ink-2">
              <span className="size-1.5 rounded-full bg-accent" /> Buyer refund · 1.50
            </span>
          </div>
        </div>

        {/* Floating evidence + escrow chips */}
        <div className="absolute -top-11 right-2 flex items-center gap-2 rounded-lg bg-raised px-3 py-2 shadow-pop ring-1 ring-inset ring-line-2 animate-[auth-float_6s_ease-in-out_infinite_reverse]">
          <BadgeCheck className="size-4 text-success" />
          <span className="text-[11px] font-medium text-ink">
            <span className="num">7 / 10</span> criteria verified
          </span>
        </div>
        <div className="absolute -bottom-5 -left-2 flex items-center gap-2 rounded-lg bg-raised px-3 py-2 shadow-pop ring-1 ring-inset ring-line-2">
          <Lock className="size-3.5 text-ink-2" />
          <span className="text-[11px] font-medium text-ink">Funds locked in escrow</span>
        </div>
      </div>
    </figure>
  );
}
