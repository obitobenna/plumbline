"use client";

import { WalletReadyState, type WalletName } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import { Copy, ExternalLink, LogOut, ShieldCheck, Wallet } from "lucide-react";
import { useState } from "react";
import { useBalances } from "@/components/solana/useBalances";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Notice, Spinner } from "@/components/ui/States";
import { cn } from "@/lib/cn";
import { formatUsdc } from "@/lib/format";
import { explorerAddress, shortAddress } from "@/lib/solana/config";
import { useWorkspace } from "./WorkspaceProvider";

/** Connect a Solana wallet (Devnet). Wallets are discovered via the Wallet Standard. */
export function WalletDialog() {
  const { walletOpen, setWalletOpen } = useWorkspace();
  const { wallets, wallet, select, publicKey, connecting, connected, disconnect } = useWallet();
  const { sol, usdc } = useBalances();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const available = wallets.filter(
    (w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable,
  );

  function choose(name: WalletName) {
    setError(null);
    try {
      select(name); // autoConnect connects as soon as a wallet is selected
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not connect to the wallet.");
    }
  }

  const address = publicKey?.toBase58();

  return (
    <Dialog
      open={walletOpen}
      onClose={() => setWalletOpen(false)}
      title={connected ? "Wallet connected" : "Connect a Solana wallet"}
      description={
        connected
          ? "This wallet funds escrows and accepts deliveries. Set your wallet app to Devnet."
          : "Funding escrow and accepting deliveries are signed by your wallet. Plumbline never holds your keys."
      }
      icon={<Wallet />}
      size="sm"
      footer={
        <Button variant="secondary" onClick={() => setWalletOpen(false)}>
          Done
        </Button>
      }
    >
      {connected && address ? (
        <div className="space-y-4">
          <div className="rounded-lg bg-base px-4 py-3.5 ring-1 ring-inset ring-line">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- wallet-provided data-URI icon */}
                {wallet?.adapter.icon && <img src={wallet.adapter.icon} alt="" className="size-6 rounded" />}
                <span>
                  <span className="block text-sm text-ink">{wallet?.adapter.name}</span>
                  <span className="num block font-mono text-xs text-ink-3">{shortAddress(address, 6)}</span>
                </span>
              </span>
              <span className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Copy address"
                  onClick={() => {
                    void navigator.clipboard.writeText(address);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  <Copy />
                </Button>
                <a
                  href={explorerAddress(address)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="View on Solana Explorer"
                  className="grid size-8 place-items-center rounded-md text-ink-2 hover:bg-tint/[0.05] hover:text-ink"
                >
                  <ExternalLink className="size-4" />
                </a>
              </span>
            </div>
            {copied && <p className="mt-2 text-xs text-success">Address copied</p>}
            <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-md bg-line text-[13px]">
              <div className="bg-raised px-3 py-2">
                <dt className="text-[11px] text-ink-3">SOL (fees)</dt>
                <dd className="num text-ink">{sol === null ? "—" : sol.toFixed(3)}</dd>
              </div>
              <div className="bg-raised px-3 py-2">
                <dt className="text-[11px] text-ink-3">Devnet USDC</dt>
                <dd className="num text-ink">{usdc === null ? "—" : formatUsdc(usdc)}</dd>
              </div>
            </dl>
          </div>
          {usdc === 0 && (
            <Notice icon={<Wallet />} title="No devnet USDC yet" tone="info">
              Get test USDC at faucet.circle.com (choose Solana Devnet) to fund escrows.
            </Notice>
          )}
          <Button variant="outline" className="w-full" onClick={() => void disconnect()}>
            <LogOut /> Disconnect
          </Button>
        </div>
      ) : (
        <>
          {available.length === 0 ? (
            <Notice icon={<Wallet />} title="No Solana wallet found in this browser" tone="neutral">
              Install Phantom, Solflare or Backpack, switch it to Devnet, then reopen this dialog.
            </Notice>
          ) : (
            <ul className="space-y-2">
              {available.map((w) => (
                <li key={w.adapter.name}>
                  <button
                    type="button"
                    onClick={() => choose(w.adapter.name)}
                    disabled={connecting}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg bg-base px-3.5 py-3 text-left ring-1 ring-inset ring-line transition-colors hover:bg-tint/[0.03] hover:ring-line-3 disabled:opacity-60",
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- wallet-provided data-URI icon */}
                    <img src={w.adapter.icon} alt="" className="size-8 rounded-md" />
                    <span className="flex-1">
                      <span className="block text-sm text-ink">{w.adapter.name}</span>
                      <span className="block text-xs text-success">Detected</span>
                    </span>
                    {connecting && wallet?.adapter.name === w.adapter.name ? <Spinner /> : <span className="text-xs text-ink-3">Connect</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && <p className="mt-3 text-xs text-danger">{error}</p>}
          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-ink-3">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Connecting shares only your public address. Every fund movement asks for your signature in the wallet.
          </p>
        </>
      )}
    </Dialog>
  );
}

export function WalletButton({ compact = false }: { compact?: boolean }) {
  const { setWalletOpen } = useWorkspace();
  const { publicKey, connected } = useWallet();
  const address = publicKey?.toBase58();
  return (
    <Button
      variant="secondary"
      size={compact ? "icon" : "md"}
      onClick={() => setWalletOpen(true)}
      aria-label={connected && address ? `Wallet ${address}` : "Connect wallet"}
      className={compact ? undefined : "h-9 gap-2"}
    >
      <Wallet />
      {!compact &&
        (connected && address ? (
          <>
            <span className="num font-mono text-[13px]">{shortAddress(address)}</span>
            <span className="size-1.5 rounded-full bg-success" aria-hidden />
          </>
        ) : (
          <>
            <span>Connect wallet</span>
            <span className="size-1.5 rounded-full border border-ink-3" aria-hidden />
          </>
        ))}
    </Button>
  );
}
