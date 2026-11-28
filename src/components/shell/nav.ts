import { Bot, LayoutDashboard, Scale, ScrollText, Settings, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  countKey?: "attention" | "disputes";
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/agreements", label: "Agreements", icon: ScrollText, countKey: "attention" },
  { href: "/disputes", label: "Disputes", icon: Scale, countKey: "disputes" },
  { href: "/agents", label: "Agents", icon: Bot },
];

export const SECONDARY_NAV: NavItem[] = [{ href: "/settings", label: "Settings", icon: Settings }];

export interface NavCounts {
  attention: number;
  disputes: number;
}

export const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  agreements: "Agreements",
  disputes: "Disputes",
  agents: "Agents",
  settings: "Settings",
  new: "New agreement",
};

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
