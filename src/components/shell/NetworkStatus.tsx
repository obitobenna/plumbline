"use client";

import { Database, FlaskConical } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { escrowEnabled } from "@/lib/solana/config";
import { useWorkspace } from "./WorkspaceProvider";

/** Compact pill shown in the header. */
export function NetworkPill({ className }: { className?: string }) {
  return (
    <Link
      href="/settings#network"
      title={escrowEnabled ? "Solana Devnet · escrow program live" : "Solana Devnet · escrow program not configured"}
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-md px-2.5 text-xs font-medium text-ink-2 ring-1 ring-inset ring-line-2 transition-colors hover:bg-tint/[0.04] hover:text-ink",
        className,
      )}
    >
      <span className="relative flex size-2">
        <span className={cn("absolute inset-0 rounded-full", escrowEnabled ? "bg-success/30" : "bg-warning/30")} />
        <span className={cn("relative m-auto size-1.5 rounded-full", escrowEnabled ? "bg-success" : "bg-warning")} />
      </span>
      Devnet
      <span className="text-ink-4">·</span>
      <span className="text-ink-3">{escrowEnabled ? "live" : "offline"}</span>
    </Link>
  );
}

/** Sidebar footer: honest environment status. */
export function NetworkStatusPanel() {
  const { dataSource } = useWorkspace();
  const db = dataSource === "supabase";
  return (
    <div className="rounded-lg bg-canvas/60 p-3 ring-1 ring-inset ring-line">
      <div className="flex items-center gap-2 text-xs font-medium text-ink">
        {db ? <Database className="size-3.5 text-info" aria-hidden /> : <FlaskConical className="size-3.5 text-warning" aria-hidden />}
        {db ? "Connected workspace" : "Demo workspace"}
      </div>
      <dl className="mt-2.5 space-y-1.5 text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-ink-3">Network</dt>
          <dd className="text-ink-2">Solana Devnet</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-ink-3">Escrow</dt>
          <dd className={escrowEnabled ? "text-success" : "text-warning"}>{escrowEnabled ? "Program live" : "Not connected"}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-ink-3">Data</dt>
          <dd className={db ? "text-success" : "text-ink-2"}>{db ? "Supabase" : "Demo fixtures"}</dd>
        </div>
      </dl>
    </div>
  );
}
