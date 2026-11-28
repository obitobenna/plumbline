"use client";

import { Bell, CheckCheck, FileText, Gavel, Scale, Settings2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "@/lib/hooks";
import { loadNotificationsAction, markNotificationsReadAction } from "@/app/(app)/notifications-actions";
import { PopoverPanel, usePopover } from "@/components/ui/Dropdown";
import { Spinner } from "@/components/ui/States";
import { RelativeTime } from "@/components/ui/Time";
import { cn } from "@/lib/cn";
import type { Notification } from "@/types/domain";
import { useWorkspace } from "./WorkspaceProvider";

const KIND_ICON = {
  dispute: Scale,
  agreement: FileText,
  settlement: Gavel,
  system: Settings2,
};

/**
 * Per-user notifications: recent workspace activity by other people.
 * Loaded after the page shell renders, refreshed whenever the menu opens.
 */
export function NotificationsMenu() {
  const { open, setOpen, rootRef } = usePopover();
  const { dataSource } = useWorkspace();
  const [items, setItems] = useState<Notification[]>([]);
  const [loaded, setLoaded] = useState(false);
  const unread = items.filter((n) => n.unread).length;
  const mounted = useMounted();

  const refresh = useCallback(async () => {
    try {
      setItems(await loadNotificationsAction());
    } catch {
      /* keep what we have */
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load from the server
    void refresh();
  }, [refresh]);

  function markRead(ids: string[]) {
    if (ids.length === 0) return;
    setItems((list) => list.map((n) => (ids.includes(n.id) ? { ...n, unread: false } : n)));
    void markNotificationsReadAction(ids);
  }

  return (
    <div ref={rootRef} className="relative">
      {/* Phones: dim the page behind the panel (the header stays visible). Tapping it closes the panel. */}
      {mounted &&
        open &&
        createPortal(<div className="fixed inset-0 z-[39] bg-scrim backdrop-blur-[1px] sm:hidden" aria-hidden />, document.body)}
      <button
        type="button"
        onClick={() => {
          if (!open) void refresh();
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative grid size-9 place-items-center rounded-md text-ink-2 transition-colors hover:bg-tint/[0.05] hover:text-ink max-sm:size-10"
      >
        <Bell className="size-[18px]" />
        {unread > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-accent ring-2 ring-canvas" aria-hidden />}
      </button>
      <PopoverPanel
        open={open}
        align="end"
        role="dialog"
        className="w-[380px] p-0 max-sm:fixed max-sm:inset-x-3 max-sm:top-[60px] max-sm:w-auto"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <p className="text-sm font-medium text-ink">Notifications</p>
            <p className="text-xs text-ink-3">{!loaded ? "Loading…" : unread ? `${unread} unread` : "All caught up"}</p>
          </div>
          <button
            type="button"
            disabled={!unread}
            onClick={() => markRead(items.filter((n) => n.unread).map((n) => n.id))}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-ink-2 transition-colors hover:bg-tint/[0.06] hover:text-ink disabled:opacity-40"
          >
            <CheckCheck className="size-3.5" /> Mark all read
          </button>
        </div>
        {!loaded ? (
          <div className="flex justify-center py-10 text-ink-3">
            <Spinner />
          </div>
        ) : items.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-ink-3">No activity from others yet.</p>
        ) : (
          <ul className="max-h-[360px] overflow-y-auto p-1 max-sm:max-h-[calc(100dvh-190px)] max-sm:p-1.5">
            {items.map((n) => {
              const Icon = KIND_ICON[n.kind];
              return (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={() => {
                      markRead([n.id]);
                      setOpen(false);
                    }}
                    className="flex gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-tint/[0.05] max-sm:py-3.5"
                  >
                    <span
                      className={cn(
                        "mt-0.5 grid size-7 shrink-0 place-items-center rounded-md ring-1 ring-inset",
                        n.unread ? "bg-accent/10 text-accent-ink ring-accent/20" : "bg-tint/[0.03] text-ink-3 ring-line",
                      )}
                    >
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className={cn("text-[13px]", n.unread ? "font-medium text-ink" : "text-ink-2")}>{n.title}</span>
                        <RelativeTime at={n.at} className="num shrink-0 text-[11px] text-ink-3" />
                      </span>
                      {n.body && <span className="mt-0.5 block text-xs leading-[18px] text-ink-3">{n.body}</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <p className="border-t border-line px-4 py-2.5 text-[11px] text-ink-3">
          {dataSource === "supabase" ? "In-app only. Email and webhook delivery are not configured." : "Demo notifications. Delivery channels are not configured."}
        </p>
      </PopoverPanel>
    </div>
  );
}
