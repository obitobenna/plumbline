"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Bot, CornerDownLeft, Scale, ScrollText, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import { useMounted } from "@/lib/hooks";
import { useWorkspace } from "./WorkspaceProvider";

export interface SearchEntry {
  kind: "agreement" | "dispute" | "agent";
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

const KIND = {
  agreement: { label: "Agreements", icon: ScrollText },
  dispute: { label: "Disputes", icon: Scale },
  agent: { label: "Agents", icon: Bot },
};

/** ⌘K search across agreements, disputes and agents. */
export function CommandSearch({ entries }: { entries: SearchEntry[] }) {
  const { searchOpen: open, setSearchOpen: setOpen, drafts } = useWorkspace();
  const mounted = useMounted();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => () => setOpen(false), [setOpen]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [open]);

  const all = useMemo<SearchEntry[]>(
    () => [
      ...drafts.map((d) => ({
        kind: "agreement" as const,
        id: d.id,
        title: d.title,
        subtitle: `${d.id} · Local draft`,
        href: `/agreements/${d.id}`,
      })),
      ...entries,
    ],
    [drafts, entries],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? all.filter((e) => `${e.id} ${e.title} ${e.subtitle}`.toLowerCase().includes(q))
      : all.filter((e) => e.kind !== "agent").slice(0, 6);
    return list.slice(0, 12);
  }, [all, query]);

  function close() {
    setOpen(false);
    setQuery("");
    setCursor(0);
  }

  function go(entry: SearchEntry | undefined) {
    if (!entry) return;
    close();
    router.push(entry.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[cursor]);
    } else if (e.key === "Escape") {
      close();
    }
  }

  if (!mounted) return null;

  let lastKind: SearchEntry["kind"] | null = null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90]">
          <motion.div
            className="absolute inset-0 bg-scrim backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={close}
            aria-hidden
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            className="relative mx-3 mt-[12vh] max-w-xl overflow-hidden rounded-xl bg-raised shadow-pop sm:mx-auto"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-4 shrink-0 text-ink-3" aria-hidden />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCursor(0);
                }}
                onKeyDown={onKeyDown}
                placeholder="Search agreements, disputes and agents"
                aria-label="Search"
                role="combobox"
                aria-expanded="true"
                aria-controls="command-results"
                aria-activedescendant={results[cursor] ? `cmd-${results[cursor].id}` : undefined}
                className="h-12 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-3 focus:shadow-none focus:outline-none"
              />
              <kbd className="rounded bg-tint/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-ink-3">ESC</kbd>
            </div>
            <ul id="command-results" role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
              {results.length === 0 && (
                <li className="px-3 py-10 text-center text-[13px] text-ink-3">No matches for “{query}”.</li>
              )}
              {results.map((r, i) => {
                const header = r.kind !== lastKind;
                lastKind = r.kind;
                const Icon = KIND[r.kind].icon;
                return (
                  <li key={`${r.kind}-${r.id}`} role="presentation">
                    {header && <p className="eyebrow px-2.5 pb-1 pt-2.5">{query ? KIND[r.kind].label : `Recent ${KIND[r.kind].label.toLowerCase()}`}</p>}
                    <button
                      id={`cmd-${r.id}`}
                      type="button"
                      role="option"
                      aria-selected={i === cursor}
                      onMouseEnter={() => setCursor(i)}
                      onClick={() => go(r)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors",
                        i === cursor ? "bg-tint/[0.07]" : "",
                      )}
                    >
                      <Icon className="size-4 shrink-0 text-ink-3" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] text-ink">{r.title}</span>
                        <span className="num block truncate font-mono text-[11px] text-ink-3">{r.subtitle}</span>
                      </span>
                      {i === cursor ? (
                        <CornerDownLeft className="size-3.5 text-ink-3" aria-hidden />
                      ) : (
                        <ArrowRight className="size-3.5 text-transparent" aria-hidden />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-[11px] text-ink-3">
              <span><kbd className="font-mono">↑↓</kbd> navigate</span>
              <span><kbd className="font-mono">↵</kbd> open</span>
              <span className="ml-auto">Searching demo data</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
