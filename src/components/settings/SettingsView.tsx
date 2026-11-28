"use client";

import { Bell, Check, CircleDashed, Info, KeyRound, Network, Palette, UserCog, Wallet } from "lucide-react";
import { ApiKeysCard } from "./ApiKeysCard";
import { useEffect, useState } from "react";
import { useWorkspace } from "@/components/shell/WorkspaceProvider";
import { ThemePicker } from "@/components/theme/Theme";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { FilterDropdown } from "@/components/ui/Dropdown";
import { FormField, TextInput, Toggle } from "@/components/ui/Form";
import { Notice } from "@/components/ui/States";
import { cn } from "@/lib/cn";
import { getEscrowConnection } from "@/services/escrow";
import { clerkEnabled } from "@/lib/auth-config";
import { escrowEnabled, explorerAddress, shortAddress } from "@/lib/solana/config";
import { useWallet } from "@solana/wallet-adapter-react";

const PREFS_KEY = "plumbline.demo.prefs.v1";

interface Prefs {
  workspaceName: string;
  primaryRole: "buyer" | "worker" | "both";
  notify: Record<string, boolean>;
}

const DEFAULT_PREFS: Prefs = {
  workspaceName: "Atlas Labs procurement",
  primaryRole: "buyer",
  notify: {
    dispute_opened: true,
    verdict_proposed: true,
    delivery_submitted: true,
    settlement: true,
    deadline: false,
  },
};

const NOTIFY = [
  { key: "dispute_opened", label: "Dispute opened", description: "When either party contests a delivery." },
  { key: "verdict_proposed", label: "Verdict proposed", description: "When Plumbline Arbiter publishes a recommendation." },
  { key: "delivery_submitted", label: "Delivery submitted", description: "When a worker submits evidence for review." },
  { key: "settlement", label: "Settlement status changes", description: "Approval, authorization and execution." },
  { key: "deadline", label: "Deadline reminders", description: "24 hours before an agreement is due." },
];

const INTEGRATIONS = [
  { name: "Solana escrow program", role: "Holds USDC and executes settlements", state: escrowEnabled ? "Live on Devnet" : "Not deployed" },
  { name: "USDC (SPL)", role: "Transaction value", state: "Devnet USDC" },
  { name: "Firecrawl", role: "Inspects submitted web evidence", state: "firecrawl", key: "firecrawl" },
  { name: "ElevenLabs", role: "Spoken verdicts", state: "elevenlabs", key: "elevenlabs" },
  { name: "Supabase", role: "Application data and case history", state: "Demo fixtures", key: "supabase" },
  { name: "Clerk", role: "Authentication and user accounts", state: clerkEnabled ? "Connected" : "Not configured" },
];

const SECTIONS = [
  { id: "account", label: "Account", icon: UserCog },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "wallet", label: "Wallet", icon: Wallet },
  { id: "network", label: "Network", icon: Network },
  { id: "api", label: "API keys", icon: KeyRound },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "about", label: "Application", icon: Info },
];

export function SettingsView({ services }: { services: { firecrawl: boolean; elevenlabs: boolean } }) {
  const { setWalletOpen, dataSource } = useWorkspace();
  const { publicKey, wallet } = useWallet();
  const walletAddress = publicKey?.toBase58();
  const walletName = wallet?.adapter.name;
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [saved, setSaved] = useState(false);
  const escrow = getEscrowConnection();

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore per-viewer preferences
      if (raw) setPrefs({ ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) });
    } catch {
      /* storage unavailable */
    }
  }, []);

  function update(patch: Partial<Prefs>) {
    setPrefs((p) => ({ ...p, ...patch }));
    setSaved(false);
  }

  function save() {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      /* storage unavailable */
    }
    setSaved(true);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="Settings sections" className="min-w-0 lg:sticky lg:top-20">
        <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 lg:flex-col">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="flex h-9 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md px-3 text-[13px] text-ink-2 transition-colors hover:bg-tint/[0.04] hover:text-ink"
              >
                <s.icon className="size-4 text-ink-3" aria-hidden />
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0 space-y-5">
        <Card id="account" className="scroll-mt-20">
          <CardHeader title="Account preferences" description="Stored in this browser only." icon={<UserCog />} />
          <div className="space-y-5 border-t border-line px-5 py-5">
            {!clerkEnabled && (
              <Notice icon={<CircleDashed />} title="Authentication is not configured">
                Anyone who can reach this app can use the workspace. Add Clerk keys to .env.local to require sign-in.
              </Notice>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField label="Workspace name" htmlFor="s-name">
                <TextInput id="s-name" value={prefs.workspaceName} onChange={(e) => update({ workspaceName: e.target.value })} />
              </FormField>
              <FormField label="Primary role" hint="How this workspace mainly uses Plumbline.">
                <FilterDropdown
                  label="Role"
                  value={prefs.primaryRole}
                  onChange={(v) => update({ primaryRole: v })}
                  options={[
                    { value: "buyer", label: "Buying agent work" },
                    { value: "worker", label: "Selling agent work" },
                    { value: "both", label: "Both" },
                  ]}
                  className="[&>button]:h-10"
                />
              </FormField>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField label="Settlement currency" hint="Plumbline settles in USDC only.">
                <TextInput value="USDC" disabled className="cursor-not-allowed opacity-60" />
              </FormField>
              <FormField label="Time zone" hint="All timestamps display in UTC.">
                <TextInput value="UTC" disabled className="cursor-not-allowed opacity-60" />
              </FormField>
            </div>
          </div>
          <footer className="flex items-center justify-end gap-3 border-t border-line px-5 py-3">
            {saved && (
              <span className="flex items-center gap-1.5 text-xs text-success" role="status">
                <Check className="size-3.5" /> Saved in this browser
              </span>
            )}
            <Button variant="primary" size="sm" onClick={save}>
              Save preferences
            </Button>
          </footer>
        </Card>

        <Card id="appearance" className="scroll-mt-20">
          <CardHeader
            title="Appearance"
            description="System follows your device setting. Applies instantly and is remembered in this browser."
            icon={<Palette />}
          />
          <div className="border-t border-line px-5 py-5">
            <ThemePicker />
          </div>
        </Card>

        <Card id="wallet" className="scroll-mt-20">
          <CardHeader title="Wallet connection" description="Funds escrow and signs settlement authorizations." icon={<Wallet />} />
          <div className="flex flex-col gap-4 border-t border-line px-5 py-5 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {walletAddress ? (
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-success/10 text-success ring-1 ring-inset ring-success/25">
                  <Wallet className="size-4" aria-hidden />
                </span>
              ) : (
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-dashed border-line-3 text-ink-3">
                  <CircleDashed className="size-4" aria-hidden />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-ink">
                  {walletAddress ? `${walletName ?? "Wallet"} connected` : "No wallet connected"}
                </p>
                {walletAddress ? (
                  <p className="truncate text-xs text-ink-3">
                    <span className="font-mono">{shortAddress(walletAddress, 6)}</span> · Solana Devnet
                  </p>
                ) : (
                  <p className="text-xs leading-[18px] text-ink-3">Connect Phantom, Solflare or Backpack on Devnet.</p>
                )}
              </div>
            </div>
            <Button variant="secondary" onClick={() => setWalletOpen(true)}>
              <Wallet /> {walletAddress ? "Manage wallet" : "Connect wallet"}
            </Button>
          </div>
        </Card>

        <Card id="network" className="scroll-mt-20">
          <CardHeader title="Network" description="Where escrow accounts and settlements live." icon={<Network />} />
          <div className="border-t border-line px-5 py-5">
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Cluster">
              {[
                { id: "devnet", label: "Solana Devnet", detail: "Test USDC · selected", on: true },
                { id: "mainnet", label: "Solana Mainnet", detail: "Not available in this build", on: false },
              ].map((n) => (
                <div
                  key={n.id}
                  role="radio"
                  aria-checked={n.on}
                  aria-disabled={!n.on}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-4 py-3 ring-1 ring-inset",
                    n.on ? "bg-accent/[0.06] ring-accent/30" : "opacity-50 ring-line",
                  )}
                >
                  <span className={cn("grid size-4 place-items-center rounded-full ring-1 ring-inset", n.on ? "ring-accent" : "ring-line-3")}>
                    {n.on && <span className="size-2 rounded-full bg-accent" />}
                  </span>
                  <span>
                    <span className="block text-[13px] text-ink">{n.label}</span>
                    <span className="block text-xs text-ink-3">{n.detail}</span>
                  </span>
                </div>
              ))}
            </div>
            <dl className="mt-5 divide-y divide-line rounded-lg text-[13px] ring-1 ring-inset ring-line">
              {[
                { k: "RPC endpoint", v: escrow.rpcHost },
                { k: "Escrow program ID", v: escrow.programId ?? "Not deployed", href: escrow.programId ? explorerAddress(escrow.programId) : undefined },
                { k: "USDC mint", v: escrow.usdcMint, href: explorerAddress(escrow.usdcMint) },
                { k: "Status", v: escrow.reason },
              ].map((r) => (
                <div key={r.k} className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:justify-between">
                  <dt className="text-ink-3">{r.k}</dt>
                  <dd className="break-words text-ink-2">
                    {"href" in r && r.href ? (
                      <a href={r.href} target="_blank" rel="noreferrer" className="break-all font-mono text-accent-ink hover:underline">
                        {r.v} ↗
                      </a>
                    ) : (
                      r.v
                    )}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="eyebrow mt-6">Integrations</p>
            <ul className="mt-2 divide-y divide-line rounded-lg ring-1 ring-inset ring-line">
              {INTEGRATIONS.map((raw) => {
                const key = "key" in raw ? raw.key : undefined;
                const state =
                  key === "supabase"
                    ? dataSource === "supabase" ? "Connected" : raw.state
                    : key === "firecrawl" || key === "elevenlabs"
                      ? services[key] ? "Connected" : "Not configured"
                      : raw.state;
                const i = { ...raw, state };
                return (
                <li key={i.name} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span className="min-w-0">
                    <span className="block text-[13px] text-ink">{i.name}</span>
                    <span className="block text-xs text-ink-3">{i.role}</span>
                  </span>
                  <Badge tone={i.state === "Connected" || i.state === "Live on Devnet" ? "success" : i.state === "Demo fixtures" ? "warning" : "neutral"}>
                    {i.state}
                  </Badge>
                </li>
                );
              })}
            </ul>
          </div>
        </Card>

        <ApiKeysCard />

        <Card id="notifications" className="scroll-mt-20">
          <CardHeader title="Notification preferences" description="Choose which events notify you." icon={<Bell />} />
          <div className="space-y-4 border-t border-line px-5 py-5">
            {NOTIFY.map((n) => (
              <Toggle
                key={n.key}
                id={`n-${n.key}`}
                checked={prefs.notify[n.key] ?? false}
                onChange={(v) => update({ notify: { ...prefs.notify, [n.key]: v } })}
                label={n.label}
                description={n.description}
              />
            ))}
            <Notice icon={<CircleDashed />} title="Delivery channels are not configured" tone="neutral">
              Notifications appear in the app only. Email and webhook delivery are not part of this build.
            </Notice>
          </div>
          <footer className="flex justify-end border-t border-line px-5 py-3">
            <Button variant="secondary" size="sm" onClick={save}>
              Save notification settings
            </Button>
          </footer>
        </Card>

        <Card id="about" className="scroll-mt-20">
          <CardHeader title="Application" icon={<Info />} />
          <dl className="grid gap-px border-t border-line bg-line text-[13px] sm:grid-cols-2">
            {[
              { k: "Version", v: "0.1.0" },
              { k: "Build", v: "Frontend prototype" },
              { k: "Data source", v: dataSource === "supabase" ? "Supabase (Postgres)" : "Demo fixtures (services/*)" },
              { k: "Clock", v: "Device time, displayed in UTC" },
              { k: "Arbitration engine", v: "Plumbline Arbiter · demo (no model calls)" },
              { k: "Escrow", v: escrowEnabled ? "Solana program · Devnet" : "Not configured" },
            ].map((r) => (
              <div key={r.k} className="bg-base px-5 py-3">
                <dt className="eyebrow">{r.k}</dt>
                <dd className="mt-1 text-ink">{r.v}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
