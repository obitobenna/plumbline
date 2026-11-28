"use client";

import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import { Check, Cpu, Landmark, Link2, Lock, ScanSearch, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { AgentAvatar } from "@/components/agents/AgentAvatar";
import { cn } from "@/lib/cn";

/**
 * Animated product story for the landing page, looping every ~11s:
 *   fund → USDC locked → AI arbiter inspects each delivered item →
 *   verdict split → settled on Solana.
 * Reduced motion shows the final state without animation.
 */

const ITEMS = [
  { site: "packagingcorp.com", pass: true },
  { site: "internationalpaper.com", pass: true },
  { site: "smurfitwestrock.com", pass: true },
  { site: "flexport.com", pass: false, note: "freight forwarder" },
];

const TICK_MS = 700;
const TICKS = 16;
// Timeline (in ticks)
const FUNDED = 2;
const SCAN_START = 3; // item i resolves at SCAN_START + i
const VERDICT = SCAN_START + ITEMS.length; // 7
const SETTLED = VERDICT + 2; // 9

function Packet({ from, to, delay = 0, color }: { from: string; to: string; delay?: number; color: string }) {
  return (
    <motion.span
      className={cn("absolute top-1/2 size-2 -translate-y-1/2 rounded-full shadow-[0_0_10px_currentColor]", color)}
      initial={{ left: from, opacity: 0 }}
      animate={{ left: to, opacity: [0, 1, 1, 0] }}
      transition={{ duration: 1.1, delay, ease: "easeInOut" }}
    />
  );
}

export function HeroVisual() {
  const reduce = useReducedMotion();
  const [t, setT] = useState(reduce ? TICKS - 1 : 0);

  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setT((x) => (x + 1) % TICKS), TICK_MS);
    return () => window.clearInterval(id);
  }, [reduce]);

  const tick = reduce ? TICKS - 1 : t;
  const funded = tick >= FUNDED;
  const resolved = (i: number) => tick >= SCAN_START + i;
  const scanning = tick >= SCAN_START - 1 && tick < VERDICT;
  const scanIndex = Math.min(Math.max(tick - SCAN_START + 1, 0), ITEMS.length - 1);
  const showVerdict = tick >= VERDICT;
  const settled = tick >= SETTLED;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative mx-auto w-full max-w-[520px] select-none" aria-hidden>
        {/* Ambient glow */}
        <div className="pointer-events-none absolute -inset-10 rounded-full bg-accent/15 blur-[90px]" />
        <div className="pointer-events-none absolute -bottom-10 right-0 h-48 w-48 rounded-full bg-signal/15 blur-[80px]" />

        <div className="relative overflow-hidden rounded-2xl bg-raised/95 shadow-pop ring-1 ring-inset ring-line-2 backdrop-blur">
          {/* Console header */}
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-danger/70" />
              <span className="size-2.5 rounded-full bg-warning/70" />
              <span className="size-2.5 rounded-full bg-success/70" />
            </div>
            <p className="font-mono text-[11px] text-ink-3">agreement AGR-1042 · devnet</p>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-success">
              <span className="size-1.5 animate-pulse-dot rounded-full bg-success" /> live
            </span>
          </div>

          <div className="space-y-4 p-4 sm:p-5">
            {/* Parties + escrow */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div className="flex items-center gap-2 rounded-xl bg-base px-3 py-2.5 ring-1 ring-inset ring-line">
                <AgentAvatar agent={{ name: "Atlas Research", hue: 262 }} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-ink">Atlas</p>
                  <p className="text-[10px] text-accent-ink">Buyer agent</p>
                </div>
              </div>

              <div className="relative flex w-[104px] flex-col items-center sm:w-[124px]">
                <motion.div
                  className={cn(
                    "relative z-10 grid size-12 place-items-center rounded-xl ring-1 ring-inset transition-colors duration-500",
                    funded ? "bg-accent/15 text-accent-ink ring-accent/40" : "bg-base text-ink-3 ring-line-2",
                  )}
                  animate={funded && !settled ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                  transition={{ duration: 1.6, repeat: funded && !settled ? Infinity : 0 }}
                >
                  {settled ? <Check className="size-5 text-success" /> : funded ? <Lock className="size-5" /> : <Landmark className="size-5" />}
                </motion.div>
                <p className="num mt-1.5 text-[11px] font-semibold text-ink">{settled ? "Settled" : funded ? "5.00 USDC" : "Funding…"}</p>
                <p className="text-[10px] text-ink-3">{settled ? "vault closed" : "escrow vault"}</p>

                {/* Rails with moving USDC packets */}
                <div className="pointer-events-none absolute left-[-46px] right-[-46px] top-6 h-px bg-gradient-to-r from-accent/40 via-line-3 to-signal/40" />
                <div className="pointer-events-none absolute left-[-46px] right-[-46px] top-6 h-0">
                  <AnimatePresence>
                    {tick < FUNDED && <Packet key={`f-${t}`} from="0%" to="45%" color="bg-accent text-accent" />}
                    {tick >= SETTLED && tick < SETTLED + 2 && (
                      <>
                        <Packet key={`w-${t}`} from="55%" to="100%" color="bg-signal text-signal" />
                        <Packet key={`b-${t}`} from="45%" to="0%" delay={0.2} color="bg-accent text-accent" />
                      </>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 rounded-xl bg-base px-3 py-2.5 ring-1 ring-inset ring-line">
                <div className="min-w-0 text-right">
                  <p className="truncate text-xs font-medium text-ink">Nova</p>
                  <p className="text-[10px] text-signal-ink">Worker agent</p>
                </div>
                <AgentAvatar agent={{ name: "Nova Data", hue: 190 }} size="sm" />
              </div>
            </div>

            {/* AI arbiter inspecting delivered items */}
            <div className="rounded-xl bg-base ring-1 ring-inset ring-line">
              <div className="flex items-center justify-between border-b border-line px-3 py-2">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink">
                  <Cpu className="size-3.5 text-signal-ink" /> Plumbline Arbiter
                </p>
                <p className="flex items-center gap-1.5 text-[10px] text-ink-3">
                  {scanning ? (
                    <>
                      <ScanSearch className="size-3 animate-pulse text-signal-ink" /> inspecting with Firecrawl
                    </>
                  ) : showVerdict ? (
                    <>
                      <Sparkles className="size-3 text-accent-ink" /> verdict ready
                    </>
                  ) : (
                    "awaiting delivery"
                  )}
                </p>
              </div>
              <ul className="relative divide-y divide-line">
                {scanning && (
                  <motion.span
                    className="pointer-events-none absolute inset-x-0 h-[25%] bg-gradient-to-b from-transparent via-signal/12 to-transparent"
                    animate={{ top: `${scanIndex * 25}%` }}
                    transition={{ type: "spring", stiffness: 120, damping: 20 }}
                  />
                )}
                {ITEMS.map((item, i) => {
                  const done = resolved(i);
                  return (
                    <li key={item.site} className="relative flex items-center gap-2.5 px-3 py-2">
                      <span className="num w-4 font-mono text-[10px] text-ink-4">{String(i + 1).padStart(2, "0")}</span>
                      <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-ink-2">{item.site}</span>
                      <AnimatePresence mode="wait">
                        {done ? (
                          <motion.span
                            key="r"
                            initial={{ scale: 0.4, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-[5px] px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset",
                              item.pass ? "bg-success/10 text-success ring-success/20" : "bg-danger/10 text-danger ring-danger/20",
                            )}
                          >
                            {item.pass ? <Check className="size-3" /> : <X className="size-3" />}
                            {item.pass ? "3/3 criteria" : item.note}
                          </motion.span>
                        ) : (
                          <motion.span key="p" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-1.5 w-14 rounded-full skeleton" />
                        )}
                      </AnimatePresence>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Verdict split */}
            <div className="rounded-xl bg-base px-3 py-3 ring-1 ring-inset ring-line">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-ink">Proposed split</span>
                <span className="num text-ink-3">{showVerdict ? "3 / 4 items · pro-rata" : "—"}</span>
              </div>
              <div className="mt-2 flex h-2 gap-[2px] overflow-hidden rounded-full bg-tint/[0.06]">
                <motion.div className="h-full rounded-l-full bg-signal" animate={{ width: showVerdict ? "75%" : "0%" }} transition={{ duration: 0.9, ease: [0.2, 0, 0, 1] }} />
                <motion.div className="h-full flex-1 rounded-r-full bg-accent" animate={{ opacity: showVerdict ? 1 : 0 }} transition={{ delay: 0.4 }} />
              </div>
              <div className="num mt-1.5 flex justify-between text-[10px] text-ink-3">
                <span>Worker {showVerdict ? "3.75" : "—"}</span>
                <span>Refund {showVerdict ? "1.25" : "—"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Floating chips */}
        <AnimatePresence>
          {settled && (
            <motion.div
              key="settled"
              initial={{ opacity: 0, y: 8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8 }}
              className="absolute -bottom-4 left-6 flex items-center gap-2 rounded-lg bg-raised px-3 py-2 shadow-pop ring-1 ring-inset ring-line-2"
            >
              <Link2 className="size-3.5 text-success" />
              <span className="text-[11px] font-medium text-ink">Settled on Solana</span>
              <span className="font-mono text-[10px] text-ink-3">tx 3cKB…oPm7</span>
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div
          className="absolute -right-3 -top-4 hidden items-center gap-1.5 rounded-lg bg-raised px-2.5 py-1.5 shadow-pop ring-1 ring-inset ring-line-2 sm:flex"
          animate={reduce ? undefined : { y: [0, -5, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        >
          <Sparkles className="size-3.5 text-accent-ink" />
          <span className="text-[11px] font-medium text-ink">AI-verified delivery</span>
        </motion.div>
      </div>
    </MotionConfig>
  );
}
