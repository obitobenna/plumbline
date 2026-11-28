"use client";

import { MotionConfig } from "framer-motion";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Agent } from "@/types/domain";
import { CommandSearch, type SearchEntry } from "./CommandSearch";
import { Header } from "./Header";
import { MobileDrawer } from "./MobileDrawer";
import type { NavCounts } from "./nav";
import { Sidebar } from "./Sidebar";
import { WalletDialog } from "./WalletDialog";
import { SolanaProvider } from "@/components/solana/SolanaProvider";
import { WorkspaceProvider, type DataSource } from "./WorkspaceProvider";

const COLLAPSE_KEY = "plumbline.sidebar.collapsed";

export function AppShell({
  children,
  agents,
  counts,
  searchEntries,
  dataSource,
  isDemo,
}: {
  dataSource: DataSource;
  isDemo: boolean;
  children: ReactNode;
  agents: Agent[];
  counts: NavCounts;
  searchEntries: SearchEntry[];
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore a per-viewer preference
      if (window.localStorage.getItem(COLLAPSE_KEY) === "1") setCollapsed(true);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const toggle = useCallback(() => {
    setCollapsed((c) => {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {
        /* storage unavailable */
      }
      return !c;
    });
  }, []);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <MotionConfig reducedMotion="user">
      <SolanaProvider>
      <WorkspaceProvider agents={agents} dataSource={dataSource} isDemo={isDemo}>
        <a
          href="#main"
          className="sr-only z-[100] rounded-md bg-accent px-3 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Skip to content
        </a>
        <div className="flex min-h-dvh">
          <Sidebar collapsed={collapsed} onToggle={toggle} counts={counts} />
          <MobileDrawer open={menuOpen} onClose={closeMenu} counts={counts} />
          <div className="flex min-w-0 flex-1 flex-col">
            <Header onOpenMenu={() => setMenuOpen(true)} />
            <main id="main" className="mx-auto w-full max-w-[1360px] flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
              {children}
            </main>
          </div>
        </div>
        <CommandSearch entries={searchEntries} />
        <WalletDialog />
      </WorkspaceProvider>
      </SolanaProvider>
    </MotionConfig>
  );
}
