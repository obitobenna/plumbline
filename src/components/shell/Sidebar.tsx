"use client";

import { motion } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/cn";
import { NAV_ITEMS, SECONDARY_NAV, isActive, type NavCounts, type NavItem } from "./nav";
import { NetworkStatusPanel } from "./NetworkStatus";

export function SidebarNav({
  collapsed = false,
  counts,
  onNavigate,
  layoutId = "nav-active",
}: {
  collapsed?: boolean;
  counts: NavCounts;
  onNavigate?: () => void;
  layoutId?: string;
}) {
  const pathname = usePathname();

  const renderItem = (item: NavItem) => {
    const active = isActive(pathname, item.href);
    const count = item.countKey ? counts[item.countKey] : 0;
    const Icon = item.icon;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          title={collapsed ? item.label : undefined}
          className={cn(
            "group relative flex h-9 items-center gap-3 rounded-md px-2.5 text-[13.5px] font-medium transition-colors max-lg:h-11",
            active ? "text-ink" : "text-ink-2 hover:bg-tint/[0.04] hover:text-ink",
            collapsed && "justify-center px-0",
          )}
        >
          {active && (
            <motion.span
              layoutId={layoutId}
              className="absolute inset-0 rounded-md bg-tint/[0.06] ring-1 ring-inset ring-line-2"
              transition={{ type: "spring", stiffness: 520, damping: 42 }}
            >
              <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r-full bg-accent" />
            </motion.span>
          )}
          <Icon
            className={cn("relative size-[17px] shrink-0", active ? "text-ink" : "text-ink-3 group-hover:text-ink-2")}
            aria-hidden
          />
          {!collapsed && <span className="relative flex-1 truncate">{item.label}</span>}
          {count > 0 &&
            (collapsed ? (
              <span className="absolute right-2 top-2 size-1.5 rounded-full bg-accent" aria-label={`${count} need attention`} />
            ) : (
              <span
                className={cn(
                  "num relative rounded px-1.5 text-[11px] leading-[18px]",
                  item.countKey === "disputes" ? "bg-danger/15 text-danger" : "bg-tint/[0.07] text-ink-2",
                )}
              >
                {count}
              </span>
            ))}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label="Primary" className="flex flex-1 flex-col">
      {!collapsed && <p className="eyebrow mb-2 px-2.5">Workspace</p>}
      <ul className="space-y-0.5">{NAV_ITEMS.map(renderItem)}</ul>
      <ul className="mt-6 space-y-0.5 border-t border-line pt-4">{SECONDARY_NAV.map(renderItem)}</ul>
    </nav>
  );
}

export function Sidebar({
  collapsed,
  onToggle,
  counts,
}: {
  collapsed: boolean;
  onToggle: () => void;
  counts: NavCounts;
}) {
  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 68 : 248 }}
      transition={{ type: "spring", stiffness: 380, damping: 40 }}
      className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-base/60 lg:flex"
    >
      <div className={cn("flex h-14 items-center border-b border-line", collapsed ? "justify-center" : "justify-between px-4")}>
        <Link href="/dashboard" aria-label="Plumbline dashboard" className="rounded-md">
          <Logo collapsed={collapsed} />
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={onToggle}
            className="grid size-7 place-items-center rounded-md text-ink-3 transition-colors hover:bg-tint/[0.06] hover:text-ink"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="size-4" />
          </button>
        )}
      </div>
      <div className={cn("flex flex-1 flex-col overflow-y-auto py-4", collapsed ? "px-3" : "px-3")}>
        <SidebarNav collapsed={collapsed} counts={counts} />
        <div className="mt-4">
          {collapsed ? (
            <button
              type="button"
              onClick={onToggle}
              className="mx-auto grid size-9 place-items-center rounded-md text-ink-3 transition-colors hover:bg-tint/[0.06] hover:text-ink"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="size-4" />
            </button>
          ) : (
            <NetworkStatusPanel />
          )}
        </div>
      </div>
    </motion.aside>
  );
}
