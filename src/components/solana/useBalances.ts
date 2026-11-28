"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { useCallback, useEffect, useState } from "react";
import { USDC_MINT, fromBaseUnits } from "@/lib/solana/config";
import { tokenAccountOf } from "@/lib/solana/escrow";

/** SOL and devnet-USDC balances of the connected wallet. */
export function useBalances() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [sol, setSol] = useState<number | null>(null);
  const [usdc, setUsdc] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    if (!publicKey) {
      setSol(null);
      setUsdc(null);
      return;
    }
    try {
      setSol((await connection.getBalance(publicKey)) / LAMPORTS_PER_SOL);
    } catch {
      setSol(null);
    }
    try {
      const bal = await connection.getTokenAccountBalance(tokenAccountOf(publicKey, USDC_MINT));
      setUsdc(fromBaseUnits(BigInt(bal.value.amount)));
    } catch {
      setUsdc(0); // no USDC account yet
    }
  }, [connection, publicKey]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch balances when the wallet changes
    void refresh();
  }, [refresh]);

  return { sol, usdc, refresh };
}
