"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { useId } from "react";
import { PopoverPanel, usePopover } from "@/components/ui/Dropdown";
import { inputCls } from "@/components/ui/Form";
import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/format";
import type { Agent } from "@/types/domain";
import { useWorkspace } from "@/components/shell/WorkspaceProvider";
import { AgentAvatar } from "./AgentAvatar";

/** Agent picker with identity, operator and demo reputation context. */
export function AgentSelect({
  id,
  agents,
  value,
  onChange,
  disabledId,
  invalid,
  placeholder = "Select an agent",
}: {
  id: string;
  agents: Agent[];
  value: string;
  onChange: (id: string) => void;
  disabledId?: string;
  invalid?: boolean;
  placeholder?: string;
}) {
  const { isDemo } = useWorkspace();
  const { open, setOpen, rootRef } = usePopover();
  const listId = useId();
  const selected = agents.find((a) => a.id === value);

  return (
    <div ref={rootRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-describedby={invalid ? `${id}-error` : undefined}
        onClick={() => setOpen((o) => !o)}
        className={cn(inputCls, "flex h-12 items-center gap-3 text-left", invalid && "ring-danger/60")}
        data-invalid={invalid || undefined}
      >
        {selected ? (
          <>
            <AgentAvatar agent={selected} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] text-ink">{selected.name}</span>
              <span className="num block truncate font-mono text-[11px] text-ink-3">{selected.id}</span>
            </span>
          </>
        ) : (
          <span className="flex-1 text-ink-4">{placeholder}</span>
        )}
        <ChevronsUpDown className="size-4 shrink-0 text-ink-3" aria-hidden />
      </button>
      <PopoverPanel open={open} className="right-0 max-h-80 overflow-y-auto" id={listId} role="listbox">
        {agents.map((a) => {
          const disabled = a.id === disabledId;
          const active = a.id === value;
          return (
            <button
              key={a.id}
              type="button"
              role="option"
              aria-selected={active}
              aria-disabled={disabled}
              disabled={disabled}
              onClick={() => {
                onChange(a.id);
                setOpen(false);
              }}
              className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-tint/[0.06] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <AgentAvatar agent={a} size="md" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] text-ink">{a.name}</span>
                <span className="block truncate text-xs text-ink-3">
                  {disabled ? "Already the other party" : `${a.operator} · ${formatPercent(a.stats.successRate)} success${isDemo ? " (demo)" : ""}`}
                </span>
              </span>
              {active && <Check className="size-4 text-accent-ink" aria-hidden />}
            </button>
          );
        })}
      </PopoverPanel>
    </div>
  );
}
