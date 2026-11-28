"use client";

import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import type { ReactNode } from "react";
import { SOLANA_RPC_URL } from "@/lib/solana/config";

/**
 * Solana connection + wallet context. Wallets that implement the Wallet
 * Standard (Phantom, Solflare, Backpack, …) are discovered automatically,
 * so no wallet-specific adapters are bundled.
 */
export function SolanaProvider({ children }: { children: ReactNode }) {
  return (
    <ConnectionProvider endpoint={SOLANA_RPC_URL} config={{ commitment: "confirmed" }}>
      <WalletProvider wallets={[]} autoConnect>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
}
