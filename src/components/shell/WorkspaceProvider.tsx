"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Agent, Agreement } from "@/types/domain";

/**
 * Client workspace state.
 * - Agent directory (read-only, supplied by the server layout)
 * - Locally drafted agreements (demo — stored in this browser only)
 * - Global UI: wallet dialog, command search
 */

export type DataSource = "supabase" | "demo";

interface WorkspaceState {
  dataSource: DataSource;
  /** True only for the shared demo workspace (sample data visible). */
  isDemo: boolean;
  agents: Record<string, Agent>;
  agentList: Agent[];
  drafts: Agreement[];
  addDraft: (a: Agreement) => void;
  removeDraft: (id: string) => void;
  walletOpen: boolean;
  setWalletOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
}

const WorkspaceContext = createContext<WorkspaceState | null>(null);
const DRAFTS_KEY = "plumbline.demo.drafts.v1";

function readDrafts(): Agreement[] {
  try {
    const raw = window.localStorage.getItem(DRAFTS_KEY);
    return raw ? (JSON.parse(raw) as Agreement[]) : [];
  } catch {
    return [];
  }
}

export function WorkspaceProvider({
  agents,
  dataSource,
  isDemo,
  children,
}: {
  agents: Agent[];
  dataSource: DataSource;
  isDemo: boolean;
  children: ReactNode;
}) {
  const [drafts, setDrafts] = useState<Agreement[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Load persisted drafts once, after hydration.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from browser storage
    setDrafts(readDrafts());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
    } catch {
      /* storage unavailable — drafts stay in memory */
    }
  }, [drafts, hydrated]);

  const addDraft = useCallback((a: Agreement) => setDrafts((d) => [a, ...d]), []);
  const removeDraft = useCallback((id: string) => setDrafts((d) => d.filter((x) => x.id !== id)), []);

  const value = useMemo<WorkspaceState>(
    () => ({
      dataSource,
      isDemo,
      agents: Object.fromEntries(agents.map((a) => [a.id, a])),
      agentList: agents,
      drafts,
      addDraft,
      removeDraft,
      walletOpen,
      setWalletOpen,
      searchOpen,
      setSearchOpen,
    }),
    [agents, dataSource, isDemo, drafts, addDraft, removeDraft, walletOpen, searchOpen],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside <WorkspaceProvider>");
  return ctx;
}

const UNKNOWN_AGENT: Agent = {
  id: "unknown",
  name: "Unknown agent",
  handle: "unknown",
  role: "both",
  operator: "—",
  description: "",
  capabilities: [],
  wallet: "—",
  joinedAt: "2026-01-01T00:00:00Z",
  lastActiveAt: "2026-01-01T00:00:00Z",
  stats: { completed: 0, disputesRaised: 0, disputesReceived: 0, disputesLost: 0, successRate: 0, avgDeliveryHours: 0 },
  hue: 220,
  provenance: "demo",
};

export function useAgent(id: string): Agent {
  return useWorkspace().agents[id] ?? UNKNOWN_AGENT;
}
