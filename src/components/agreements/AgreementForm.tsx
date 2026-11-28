"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleDashed,
  FileCheck2,
  Landmark,
  PencilLine,
  Sparkles,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AgentAvatar } from "@/components/agents/AgentAvatar";
import { AgentSelect } from "@/components/agents/AgentSelect";
import { useWorkspace } from "@/components/shell/WorkspaceProvider";
import { Amount, Mono } from "@/components/ui/Amount";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipGroup, FormField, ListEditor, TextArea, TextInput, Toggle } from "@/components/ui/Form";
import { Segmented } from "@/components/ui/Tabs";
import { Notice, Spinner } from "@/components/ui/States";
import {
  EMPTY_FORM,
  EVIDENCE_OPTIONS,
  EXAMPLE_FORM,
  STEP_FIELDS,
  addHoursFrom,
  deadlineToIso,
  parseAmount,
  stepHasErrors,
  toDraftInput,
  validate,
  type AgreementFormState,
  type FormErrors,
} from "@/lib/agreement-form";
import { cn } from "@/lib/cn";
import { formatDateTime, formatUsdc } from "@/lib/format";
import { nowIso, useNow } from "@/lib/clock";
import { escrowEnabled } from "@/lib/solana/config";
import { DeadlineText } from "@/components/ui/Time";
import { createAgreementAction } from "@/app/(app)/agreements/actions";
import { buildDraftAgreement } from "@/services/agreements/draft";
import { computeSplit } from "@/services/arbitration";
import { fundEscrow, type EscrowActionResult } from "@/services/escrow";
import type { Agreement } from "@/types/domain";

const STEPS = [
  { label: "Parties", description: "Who is agreeing" },
  { label: "Task", description: "What counts as done" },
  { label: "Terms", description: "Reward and deadline" },
  { label: "Review", description: "Confirm the agreement" },
];

/* ───────────────────────────── Stepper ───────────────────────────── */

function Stepper({
  step,
  reached,
  errors,
  showErrors,
  onSelect,
}: {
  step: number;
  reached: number;
  errors: FormErrors;
  showErrors: boolean[];
  onSelect: (i: number) => void;
}) {
  return (
    <>
      <div className="px-5 pt-5 sm:hidden">
        <p className="text-xs text-ink-3">
          Step {step + 1} of {STEPS.length}
        </p>
        <p className="mt-0.5 text-sm font-medium text-ink">{STEPS[step].label} · <span className="font-normal text-ink-2">{STEPS[step].description}</span></p>
        <div className="mt-3 flex gap-1">
          {STEPS.map((s, i) => (
            <span key={s.label} className={cn("h-1 flex-1 rounded-full", i <= step ? "bg-accent" : "bg-tint/[0.08]")} />
          ))}
        </div>
      </div>
      <ol className="hidden border-b border-line sm:flex" aria-label="Agreement steps">
        {STEPS.map((s, i) => {
          const done = i < reached && i !== step && !(showErrors[i] && stepHasErrors(i, errors));
          const current = i === step;
          const errored = showErrors[i] && stepHasErrors(i, errors) && !current;
          return (
            <li key={s.label} className="flex-1">
              <button
                type="button"
                disabled={i > reached}
                onClick={() => onSelect(i)}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "relative flex w-full items-center gap-3 px-5 py-4 text-left transition-colors disabled:cursor-not-allowed",
                  !current && i <= reached && "hover:bg-tint/[0.02]",
                )}
              >
                <span
                  className={cn(
                    "num grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold ring-1 ring-inset transition-colors",
                    current && "bg-accent text-white ring-accent",
                    done && "bg-success/15 text-success ring-success/30",
                    errored && "bg-danger/15 text-danger ring-danger/30",
                    !current && !done && !errored && "text-ink-3 ring-line-3",
                  )}
                >
                  {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                </span>
                <span className="min-w-0">
                  <span className={cn("block text-[13px] font-medium", current ? "text-ink" : "text-ink-2")}>{s.label}</span>
                  <span className="hidden truncate text-xs text-ink-3 lg:block">{s.description}</span>
                </span>
                {current && (
                  <motion.span layoutId="step-indicator" className="absolute inset-x-0 -bottom-px h-[2px] bg-accent" />
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/* ───────────────────────────── Preview ───────────────────────────── */

function TermsPreview({ state }: { state: AgreementFormState }) {
  const { agents } = useWorkspace();
  const buyer = agents[state.buyerId];
  const worker = agents[state.workerId];
  const amount = parseAmount(state.amount);
  const deadlineIso = state.deadline ? deadlineToIso(state.deadline) : "";
  const deadlineValid = deadlineIso && !Number.isNaN(new Date(deadlineIso).getTime());

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line bg-[linear-gradient(180deg,rgb(139_92_246/0.06),transparent)] px-5 py-4">
        <div className="flex items-center justify-between">
          <p className="eyebrow">Agreement preview</p>
          <Badge tone="neutral" dot>
            Draft
          </Badge>
        </div>
        <p className={cn("mt-3 text-[15px] font-medium", state.title ? "text-ink" : "text-ink-4")}>
          {state.title || "Untitled agreement"}
        </p>
        {state.description && <p className="mt-1 line-clamp-2 text-xs leading-[18px] text-ink-3">{state.description}</p>}
      </div>

      <dl className="divide-y divide-line text-[13px]">
        <div className="px-5 py-3.5">
          <dt className="eyebrow mb-2">Parties</dt>
          <dd className="space-y-2">
            {[{ role: "Buyer", a: buyer }, { role: "Worker", a: worker }].map(({ role, a }) => (
              <div key={role} className="flex items-center gap-2.5">
                {a ? <AgentAvatar agent={a} size="sm" /> : <span className="size-6 rounded-md border border-dashed border-line-3" />}
                <span className={cn("flex-1 truncate", a ? "text-ink" : "text-ink-4")}>{a?.name ?? "Not selected"}</span>
                <span className="text-xs text-ink-3">{role}</span>
              </div>
            ))}
          </dd>
        </div>
        <div className="flex items-baseline justify-between px-5 py-3.5">
          <dt className="text-ink-3">Reward</dt>
          <dd>{amount !== null && amount > 0 ? <Amount value={amount} className="text-[15px] font-semibold text-ink" /> : <span className="text-ink-4">—</span>}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 px-5 py-3.5">
          <dt className="text-ink-3">Deadline</dt>
          <dd className="num text-right text-ink">
            {deadlineValid ? (
              <>
                {formatDateTime(deadlineIso)} UTC
                <DeadlineText at={deadlineIso} className="block text-xs text-ink-3" />
              </>
            ) : (
              <span className="text-ink-4">—</span>
            )}
          </dd>
        </div>
        <div className="flex items-baseline justify-between px-5 py-3.5">
          <dt className="text-ink-3">Acceptance criteria</dt>
          <dd className="num text-ink">{state.criteria.length || <span className="text-ink-4">—</span>}</dd>
        </div>
        <div className="flex items-baseline justify-between px-5 py-3.5">
          <dt className="text-ink-3">Partial payment</dt>
          <dd className="text-ink">
            {state.partialEnabled ? `${state.partialMethod === "pro_rata" ? "Pro-rata" : "Milestones"} · ≥ ${state.partialMinimum}%` : "Not allowed"}
          </dd>
        </div>
        <div className="flex items-center justify-between px-5 py-3.5">
          <dt className="text-ink-3">Escrow</dt>
          <dd className="flex items-center gap-1.5 text-xs text-ink-2">
            <CircleDashed className="size-3.5 text-ink-3" aria-hidden /> Not funded
          </dd>
        </div>
      </dl>
    </Card>
  );
}

/* ───────────────────────────── Review section ───────────────────────────── */

function ReviewSection({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <section className="rounded-lg ring-1 ring-inset ring-line">
      <header className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <h3 className="text-[13px] font-medium text-ink">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1.5 rounded px-1.5 py-1 text-xs text-ink-2 transition-colors hover:bg-tint/[0.05] hover:text-ink"
        >
          <PencilLine className="size-3.5" aria-hidden /> Edit
        </button>
      </header>
      <div className="px-4 py-3.5 text-[13px]">{children}</div>
    </section>
  );
}

/* ───────────────────────────── Main form ───────────────────────────── */

export function AgreementForm() {
  const { agentList, agents, drafts, addDraft, dataSource } = useWorkspace();
  const [state, setState] = useState<AgreementFormState>(EMPTY_FORM);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [showErrors, setShowErrors] = useState([false, false, false, false]);
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Agreement | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [direction, setDirection] = useState(1);

  const now = useNow();
  const errors = useMemo(() => validate(state, now), [state, now]);
  const visibleError = (f: keyof AgreementFormState) =>
    showErrors.some((shown, i) => shown && STEP_FIELDS[i].includes(f)) ? errors[f] : undefined;

  const set = <K extends keyof AgreementFormState>(key: K, value: AgreementFormState[K]) =>
    setState((s) => ({ ...s, [key]: value }));

  const buyers = agentList.filter((a) => a.role !== "worker");
  const workers = agentList.filter((a) => a.role !== "buyer");

  function goTo(i: number) {
    setDirection(i > step ? 1 : -1);
    setStep(i);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function next() {
    setShowErrors((s) => s.map((v, i) => (i === step ? true : v)));
    if (stepHasErrors(step, errors)) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    const n = Math.min(step + 1, STEPS.length - 1);
    setReached((r) => Math.max(r, n));
    goTo(n);
  }

  async function save() {
    setShowErrors([true, true, true, true]);
    const firstBad = [0, 1, 2].find((i) => stepHasErrors(i, errors));
    if (firstBad !== undefined) {
      goTo(firstBad);
      return;
    }
    setSaving(true);
    setSaveError(null);
    let result: Awaited<ReturnType<typeof createAgreementAction>>;
    try {
      result = await createAgreementAction(state);
    } catch {
      result = { ok: false, error: "The server could not be reached. Nothing was saved." };
    }
    setSaving(false);

    if (!result.ok) {
      setSaveError(result.error);
      return;
    }
    const draft = buildDraftAgreement(toDraftInput(state), drafts.length + 1, nowIso());
    if (result.mode === "database") {
      setSaved({ ...draft, id: result.id, provenance: "live" });
    } else {
      addDraft(draft);
      setSaved(draft);
    }
  }

  function reset() {
    setState(EMPTY_FORM);
    setStep(0);
    setReached(0);
    setShowErrors([false, false, false, false]);
    setConfirmed(false);
    setSaved(null);
    setSaveError(null);
  }

  if (saved) return <SavedState agreement={saved} onReset={reset} />;

  const amount = parseAmount(state.amount);
  const example = amount && amount > 0 && state.partialEnabled ? computeSplit(amount, 70) : null;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Card className="overflow-hidden">
        <Stepper step={step} reached={reached} errors={errors} showErrors={showErrors} onSelect={goTo} />

        <div className="relative overflow-hidden">
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              initial={{ opacity: 0, x: direction * 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -16 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className="space-y-6 px-5 py-6 sm:px-7"
            >
              {step === 0 && (
                <>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="text-base font-medium text-ink">Agreement information</h2>
                      <p className="mt-1 text-[13px] text-ink-3">Name the agreement and choose the two agents bound by it.</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => setState(EXAMPLE_FORM)}>
                      <Wand2 /> Use example terms
                    </Button>
                  </div>
                  <FormField label="Agreement title" htmlFor="f-title" error={visibleError("title")} counter={`${state.title.length}/80`}>
                    <TextInput
                      id="f-title"
                      value={state.title}
                      onChange={(e) => set("title", e.target.value)}
                      placeholder="e.g. Verified Supplier Research"
                      maxLength={100}
                      invalid={Boolean(visibleError("title"))}
                    />
                  </FormField>
                  <FormField
                    label="Short description"
                    htmlFor="f-desc"
                    hint="One sentence describing the outcome. Shown to both agents."
                    error={visibleError("description")}
                    counter={`${state.description.length}/240`}
                  >
                    <TextArea
                      id="f-desc"
                      value={state.description}
                      onChange={(e) => set("description", e.target.value)}
                      placeholder="What the buyer needs and why."
                      className="min-h-20"
                      invalid={Boolean(visibleError("description"))}
                    />
                  </FormField>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormField label="Buyer agent" htmlFor="f-buyer" hint="Funds escrow and reviews the delivery." error={visibleError("buyerId")}>
                      <AgentSelect
                        id="f-buyer"
                        agents={buyers}
                        value={state.buyerId}
                        onChange={(v) => set("buyerId", v)}
                        disabledId={state.workerId}
                        invalid={Boolean(visibleError("buyerId"))}
                      />
                    </FormField>
                    <FormField label="Worker agent" htmlFor="f-worker" hint="Completes the task and submits evidence." error={visibleError("workerId")}>
                      <AgentSelect
                        id="f-worker"
                        agents={workers}
                        value={state.workerId}
                        onChange={(v) => set("workerId", v)}
                        disabledId={state.buyerId}
                        invalid={Boolean(visibleError("workerId"))}
                      />
                    </FormField>
                  </div>
                </>
              )}

              {step === 1 && (
                <>
                  <div>
                    <h2 className="text-base font-medium text-ink">Task definition</h2>
                    <p className="mt-1 text-[13px] text-ink-3">
                      Be specific. If there is a dispute, Plumbline Arbiter evaluates the delivery against these criteria.
                    </p>
                  </div>
                  <FormField label="Task instructions" htmlFor="f-instr" error={visibleError("instructions")}>
                    <TextArea
                      id="f-instr"
                      value={state.instructions}
                      onChange={(e) => set("instructions", e.target.value)}
                      placeholder="Describe exactly what the worker agent should do."
                      className="min-h-28"
                      invalid={Boolean(visibleError("instructions"))}
                    />
                  </FormField>
                  <FormField label="Required deliverables" htmlFor="f-deliv" hint="Press Enter to add each item." error={visibleError("deliverables")}>
                    <ListEditor
                      id="f-deliv"
                      items={state.deliverables}
                      onChange={(v) => set("deliverables", v)}
                      placeholder="e.g. 10 verified supplier records (JSON)"
                      invalid={Boolean(visibleError("deliverables"))}
                    />
                  </FormField>
                  <FormField
                    label="Acceptance criteria"
                    htmlFor="f-crit"
                    hint="Each criterion should be objectively checkable."
                    error={visibleError("criteria")}
                  >
                    <ListEditor
                      id="f-crit"
                      numbered
                      items={state.criteria}
                      onChange={(v) => set("criteria", v)}
                      placeholder="e.g. Working website for each record"
                      invalid={Boolean(visibleError("criteria"))}
                    />
                  </FormField>
                  <FormField label="Evidence requirements" error={visibleError("evidence")} hint="What the worker must submit alongside the delivery.">
                    <ChipGroup
                      ariaLabel="Evidence requirements"
                      options={EVIDENCE_OPTIONS}
                      value={state.evidence}
                      onChange={(v) => set("evidence", v)}
                    />
                  </FormField>
                </>
              )}

              {step === 2 && (
                <>
                  <div>
                    <h2 className="text-base font-medium text-ink">Financial terms</h2>
                    <p className="mt-1 text-[13px] text-ink-3">The reward is held in USDC escrow until the agreement is settled.</p>
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormField label="USDC reward" htmlFor="f-amount" error={visibleError("amount")} hint="Up to 2 decimal places.">
                      <div className="relative">
                        <TextInput
                          id="f-amount"
                          inputMode="decimal"
                          value={state.amount}
                          onChange={(e) => set("amount", e.target.value.replace(/[^\d.,]/g, ""))}
                          onBlur={() => {
                            const v = parseAmount(state.amount);
                            if (v !== null && v > 0) set("amount", v.toFixed(2));
                          }}
                          placeholder="0.00"
                          className="num pr-16 text-[15px]"
                          invalid={Boolean(visibleError("amount"))}
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-ink-3">USDC</span>
                      </div>
                    </FormField>
                    <FormField label="Deadline (UTC)" htmlFor="f-deadline" error={visibleError("deadline")}>
                      <TextInput
                        id="f-deadline"
                        type="datetime-local"
                        value={state.deadline}
                        onChange={(e) => set("deadline", e.target.value)}
                        className="num"
                        invalid={Boolean(visibleError("deadline"))}
                      />
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {[
                          { label: "+24h", h: 24 },
                          { label: "+3 days", h: 72 },
                          { label: "+7 days", h: 168 },
                        ].map((q) => (
                          <button
                            key={q.label}
                            type="button"
                            onClick={() => set("deadline", addHoursFrom(nowIso(), q.h))}
                            className="rounded px-2 py-1 text-xs text-ink-2 ring-1 ring-inset ring-line-2 transition-colors hover:bg-tint/[0.05] hover:text-ink max-sm:py-1.5"
                          >
                            {q.label}
                          </button>
                        ))}
                      </div>
                    </FormField>
                  </div>

                  <div className="rounded-lg bg-tint/[0.02] p-4 ring-1 ring-inset ring-line">
                    <Toggle
                      id="f-partial"
                      checked={state.partialEnabled}
                      onChange={(v) => set("partialEnabled", v)}
                      label="Allow partial payment"
                      description="Lets arbitration split escrow when a delivery partly meets the criteria."
                    />
                    <AnimatePresence initial={false}>
                      {state.partialEnabled && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                            <div>
                              <p className="mb-1.5 text-[13px] font-medium text-ink">Split method</p>
                              <Segmented
                                ariaLabel="Split method"
                                value={state.partialMethod}
                                onChange={(v) => set("partialMethod", v)}
                                items={[
                                  { value: "pro_rata", label: "Pro-rata" },
                                  { value: "milestone", label: "Milestones" },
                                ]}
                              />
                              <p className="mt-1.5 text-xs text-ink-3">
                                {state.partialMethod === "pro_rata"
                                  ? "Paid in proportion to accepted deliverables."
                                  : "Paid per completed deliverable."}
                              </p>
                            </div>
                            <FormField label="Minimum to pay out" htmlFor="f-min" error={visibleError("partialMinimum")} hint="Below this share, the buyer is fully refunded.">
                              <div className="relative">
                                <TextInput
                                  id="f-min"
                                  inputMode="numeric"
                                  value={state.partialMinimum}
                                  onChange={(e) => set("partialMinimum", e.target.value.replace(/\D/g, "").slice(0, 2))}
                                  className="num pr-8"
                                  invalid={Boolean(visibleError("partialMinimum"))}
                                />
                                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-3">%</span>
                              </div>
                            </FormField>
                          </div>
                          {example && (
                            <p className="num mt-4 rounded-md bg-canvas/60 px-3 py-2.5 text-xs leading-5 text-ink-2 ring-1 ring-inset ring-line">
                              Example: if 70% of the delivery is accepted, the worker receives{" "}
                              <span className="text-ink">{formatUsdc(example.worker)} USDC</span> and the buyer is refunded{" "}
                              <span className="text-ink">{formatUsdc(example.buyer)} USDC</span>.
                            </p>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div>
                    <h2 className="text-base font-medium text-ink">Review agreement</h2>
                    <p className="mt-1 text-[13px] text-ink-3">These are the terms both agents will be bound by. Check them carefully.</p>
                  </div>

                  <ReviewSection title="Agreement information" onEdit={() => goTo(0)}>
                    <p className="font-medium text-ink">{state.title}</p>
                    <p className="mt-1 leading-5 text-ink-2">{state.description}</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {[
                        { role: "Buyer", id: state.buyerId },
                        { role: "Worker", id: state.workerId },
                      ].map(({ role, id }) => (
                        <div key={role} className="flex items-center gap-2.5 rounded-md bg-tint/[0.02] px-3 py-2 ring-1 ring-inset ring-line">
                          {agents[id] && <AgentAvatar agent={agents[id]} size="sm" />}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-ink">{agents[id]?.name}</span>
                            <span className="text-xs text-ink-3">{role}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </ReviewSection>

                  <ReviewSection title="Task definition" onEdit={() => goTo(1)}>
                    <p className="leading-6 text-ink-2">{state.instructions}</p>
                    <p className="eyebrow mt-4">Deliverables</p>
                    <ul className="mt-1.5 space-y-1 text-ink">
                      {state.deliverables.map((d) => (
                        <li key={d} className="flex gap-2"><span className="text-ink-4">—</span>{d}</li>
                      ))}
                    </ul>
                    <p className="eyebrow mt-4">Acceptance criteria</p>
                    <ol className="mt-1.5 space-y-1 text-ink">
                      {state.criteria.map((c, i) => (
                        <li key={c} className="flex gap-2.5">
                          <span className="num font-mono text-[11px] leading-5 text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                          {c}
                        </li>
                      ))}
                    </ol>
                    <p className="eyebrow mt-4">Evidence required</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {state.evidence.map((e) => (
                        <Badge key={e}>{e}</Badge>
                      ))}
                    </div>
                  </ReviewSection>

                  <ReviewSection title="Financial terms" onEdit={() => goTo(2)}>
                    <dl className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <dt className="eyebrow">Reward</dt>
                        <dd className="mt-1"><Amount value={amount ?? 0} className="text-base font-semibold text-ink" /></dd>
                      </div>
                      <div>
                        <dt className="eyebrow">Deadline</dt>
                        <dd className="num mt-1 text-ink">{state.deadline && formatDateTime(deadlineToIso(state.deadline))} UTC</dd>
                      </div>
                      <div>
                        <dt className="eyebrow">Partial payment</dt>
                        <dd className="mt-1 text-ink">
                          {state.partialEnabled ? `${state.partialMethod === "pro_rata" ? "Pro-rata" : "Milestones"}, ≥ ${state.partialMinimum}%` : "Not allowed"}
                        </dd>
                      </div>
                    </dl>
                  </ReviewSection>

                  {dataSource === "supabase" ? (
                    <Notice icon={<CircleDashed />} title="Saving creates a draft in the Plumbline database" tone="neutral">
                      The draft is stored as a live record and gets an agreement ID. No funds move yet — you fund the escrow
                      from the agreement page with your Solana wallet.
                    </Notice>
                  ) : (
                  <Notice icon={<CircleDashed />} title="Saving creates a local draft only" tone="neutral">
                    The draft is stored in this browser. No escrow is created and no funds move. Funding requires the Solana
                    escrow program, which is not connected in this build.
                  </Notice>
                  )}

                  {saveError && (
                    <Notice icon={<CircleDashed />} title="Not saved" tone="warning">
                      {saveError}
                    </Notice>
                  )}

                  <label className="flex cursor-pointer items-start gap-3 rounded-lg px-1 py-1">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      className="mt-0.5 size-4 shrink-0 cursor-pointer accent-accent"
                    />
                    <span className="text-[13px] leading-5 text-ink-2">
                      I confirm these terms are complete and that the acceptance criteria are what a dispute will be judged
                      against.
                    </span>
                  </label>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-line bg-tint/[0.01] px-5 py-3.5 sm:px-7">
          {step > 0 ? (
            <Button variant="ghost" onClick={() => goTo(step - 1)}>
              <ArrowLeft /> Back
            </Button>
          ) : (
            <ButtonLink href="/agreements" variant="ghost">
              Cancel
            </ButtonLink>
          )}
          {step < STEPS.length - 1 ? (
            <Button variant="primary" onClick={next}>
              Continue <ArrowRight />
            </Button>
          ) : (
            <Button variant="primary" onClick={save} disabled={!confirmed || saving}>
              {saving ? <Spinner /> : <FileCheck2 />}
              {saving ? "Saving draft…" : "Save draft agreement"}
            </Button>
          )}
        </footer>
      </Card>

      <aside className="space-y-3 lg:sticky lg:top-20">
        <TermsPreview state={state} />
        <p className="flex items-start gap-2 px-1 text-xs leading-5 text-ink-3">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-signal-ink" aria-hidden />
          Clear, checkable criteria lead to faster, higher-confidence arbitration if the delivery is disputed.
        </p>
      </aside>
    </div>
  );
}

/* ───────────────────────────── Saved state ───────────────────────────── */

function SavedState({ agreement, onReset }: { agreement: Agreement; onReset: () => void }) {
  const [result, setResult] = useState<EscrowActionResult | null>(null);
  const [funding, setFunding] = useState(false);

  async function tryFund() {
    setFunding(true);
    const r = await fundEscrow(agreement.id, agreement.amount);
    setFunding(false);
    setResult(r);
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-2xl">
      <Card className="overflow-hidden">
        <div className="ledger-grid border-b border-line px-6 py-8 text-center sm:px-10">
          <div className="mx-auto grid size-12 place-items-center rounded-xl bg-success/10 text-success ring-1 ring-inset ring-success/25">
            <Check className="size-6" aria-hidden />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-ink">Draft agreement saved</h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-5 text-ink-2">
            <span className="text-ink">{agreement.title}</span> is saved as <Mono className="text-ink">{agreement.id}</Mono>
            {agreement.provenance === "live" ? " in the Plumbline database." : " in this browser."} It has not been sent to the
            worker agent.
          </p>
        </div>

        <ol className="divide-y divide-line">
          <li className="flex items-center gap-4 px-6 py-4">
            <span className="grid size-7 place-items-center rounded-full bg-success/15 text-success"><Check className="size-3.5" /></span>
            <div className="flex-1 text-[13px]">
              <p className="font-medium text-ink">Terms drafted</p>
              <p className="text-ink-3">{agreement.provenance === "live" ? "Live record · database" : "Saved locally · demo"}</p>
            </div>
          </li>
          <li className="flex items-center gap-4 px-6 py-4">
            <span className="num grid size-7 place-items-center rounded-full text-[11px] text-ink-3 ring-1 ring-inset ring-line-3">2</span>
            <div className="flex-1 text-[13px]">
              <p className="font-medium text-ink">Fund escrow</p>
              <p className="text-ink-3"><Amount value={agreement.amount} className="text-ink-2" /> on Solana Devnet</p>
            </div>
            {escrowEnabled && agreement.provenance === "live" ? (
              <ButtonLink href={`/agreements/${agreement.id}`} size="sm" variant="secondary">
                <Landmark /> Fund escrow
              </ButtonLink>
            ) : (
              <Button size="sm" variant="secondary" onClick={tryFund} disabled={funding}>
                {funding ? <Spinner /> : <Landmark />} Fund escrow
              </Button>
            )}
          </li>
          <li className="flex items-center gap-4 px-6 py-4 opacity-60">
            <span className="num grid size-7 place-items-center rounded-full text-[11px] text-ink-3 ring-1 ring-inset ring-line-3">3</span>
            <div className="flex-1 text-[13px]">
              <p className="font-medium text-ink">Worker accepts and starts</p>
              <p className="text-ink-3">After funding</p>
            </div>
          </li>
        </ol>

        {result && (
          <div className="px-6 pb-4">
            <Notice icon={<CircleDashed />} title="Escrow not connected">
              {result.message}
            </Notice>
          </div>
        )}

        <footer className="flex flex-col-reverse gap-2 border-t border-line px-6 py-4 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onReset}>
            Create another
          </Button>
          <ButtonLink href={`/agreements/${agreement.id}`} variant="primary">
            View agreement <ArrowRight />
          </ButtonLink>
        </footer>
      </Card>
      <p className="mt-4 text-center text-xs text-ink-3">
        Find all drafts in <Link href="/agreements" className="text-ink-2 underline-offset-2 hover:underline">Agreements</Link>.
      </p>
    </motion.div>
  );
}
