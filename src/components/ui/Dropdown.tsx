"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Shared open/close behaviour: outside click, Escape, and Activity hide. */
export function usePopover() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => () => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { open, setOpen, rootRef };
}

export function PopoverPanel({
  open,
  children,
  align = "start",
  className,
  id,
  role,
}: {
  open: boolean;
  children: ReactNode;
  align?: "start" | "end";
  className?: string;
  id?: string;
  role?: string;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          id={id}
          role={role}
          initial={{ opacity: 0, y: -4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}
          style={{ transformOrigin: align === "end" ? "top right" : "top left" }}
          className={cn(
            "absolute top-[calc(100%+6px)] z-50 min-w-48 rounded-lg bg-overlay p-1 shadow-pop",
            align === "end" ? "right-0" : "left-0",
            className,
          )}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export interface FilterOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  hint?: ReactNode;
}

/** Single-select filter dropdown with a listbox. */
export function FilterDropdown<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
  align = "start",
  className,
}: {
  label: string;
  value: T;
  options: FilterOption<T>[];
  onChange: (v: T) => void;
  icon?: ReactNode;
  align?: "start" | "end";
  className?: string;
}) {
  const { open, setOpen, rootRef } = usePopover();
  const listId = useId();
  const selected = options.find((o) => o.value === value);
  const isDefault = options[0]?.value === value;

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "inline-flex h-9 w-full items-center gap-2 rounded-md px-3 text-[13px] ring-1 ring-inset transition-colors max-sm:h-10 [&_svg]:size-3.5",
          isDefault
            ? "text-ink-2 ring-line-2 hover:bg-tint/[0.04] hover:text-ink"
            : "bg-accent/10 text-accent-ink ring-accent/30",
        )}
      >
        {icon}
        <span className="text-ink-3">{label}</span>
        <span className="truncate font-medium">{selected?.label}</span>
        <ChevronDown className={cn("ml-auto transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <PopoverPanel open={open} align={align} id={listId} role="listbox">
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-tint/[0.06]",
                active ? "text-ink" : "text-ink-2",
              )}
            >
              <Check className={cn("size-3.5 text-accent-ink", !active && "invisible")} aria-hidden />
              <span className="flex-1">{o.label}</span>
              {o.hint}
              {o.count !== undefined && <span className="num text-xs text-ink-3">{o.count}</span>}
            </button>
          );
        })}
      </PopoverPanel>
    </div>
  );
}
