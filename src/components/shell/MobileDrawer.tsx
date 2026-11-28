"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect } from "react";
import { Logo } from "@/components/brand/Logo";
import { NetworkStatusPanel } from "./NetworkStatus";
import type { NavCounts } from "./nav";
import { SidebarNav } from "./Sidebar";

export function MobileDrawer({ open, onClose, counts }: { open: boolean; onClose: () => void; counts: NavCounts }) {
  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <motion.div
            className="absolute inset-0 bg-scrim backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 42 }}
            className="absolute inset-y-0 left-0 flex w-[min(300px,86vw)] flex-col border-r border-line-2 bg-base"
          >
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <Logo />
              <button
                type="button"
                onClick={onClose}
                className="grid size-10 place-items-center rounded-md text-ink-2 hover:bg-tint/[0.06] hover:text-ink"
                aria-label="Close navigation"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="flex flex-1 flex-col overflow-y-auto px-3 py-4">
              <SidebarNav counts={counts} onNavigate={onClose} layoutId="nav-active-mobile" />
              <div className="mt-6">
                <NetworkStatusPanel />
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
