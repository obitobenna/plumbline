"use client";

import { ChevronRight, Menu, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { SEGMENT_LABELS } from "./nav";
import { NetworkPill } from "./NetworkStatus";
import { AccountControl } from "@/components/auth/Auth";
import { ThemeToggle } from "@/components/theme/Theme";
import { NotificationsMenu } from "./Notifications";
import { WalletButton } from "./WalletDialog";
import { useWorkspace } from "./WorkspaceProvider";

function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[13px] md:flex">
      {segments.map((seg, i) => {
        const href = `/${segments.slice(0, i + 1).join("/")}`;
        const last = i === segments.length - 1;
        const label = SEGMENT_LABELS[seg] ?? decodeURIComponent(seg);
        const isId = !SEGMENT_LABELS[seg];
        return (
          <Fragment key={href}>
            {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-ink-4" aria-hidden />}
            {last ? (
              <span aria-current="page" className={isId ? "num font-mono text-[12.5px] text-ink" : "font-medium text-ink"}>
                {label}
              </span>
            ) : (
              <Link href={href} className="truncate text-ink-3 transition-colors hover:text-ink">
                {label}
              </Link>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}

export function Header({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { setSearchOpen } = useWorkspace();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="flex h-14 items-center gap-3 px-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          className="grid size-10 place-items-center rounded-md text-ink-2 transition-colors hover:bg-tint/[0.05] hover:text-ink lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="size-5" />
        </button>
        <Link href="/dashboard" className="flex items-center gap-2 md:hidden" aria-label="Plumbline dashboard">
          <LogoMark className="size-6" />
          <span className="text-[15px] font-semibold tracking-[-0.02em]">Plumbline</span>
        </Link>

        <Breadcrumbs />

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden h-9 w-60 items-center gap-2 rounded-md bg-tint/[0.03] px-3 text-[13px] text-ink-3 ring-1 ring-inset ring-line-2 transition-colors hover:bg-tint/[0.05] hover:text-ink-2 lg:flex xl:w-72"
          >
            <Search className="size-4" aria-hidden />
            <span className="flex-1 text-left">Search</span>
            <kbd className="rounded bg-tint/[0.06] px-1.5 py-0.5 font-mono text-[10px]">Ctrl K</kbd>
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden size-10 place-items-center rounded-md text-ink-2 transition-colors hover:bg-tint/[0.05] hover:text-ink sm:grid lg:hidden"
            aria-label="Search"
          >
            <Search className="size-[18px]" />
          </button>
          <NetworkPill className="hidden sm:inline-flex" />
          <ThemeToggle className="hidden sm:block" />
          <NotificationsMenu />
          <div className="hidden sm:block">
            <WalletButton />
          </div>
          <div className="sm:hidden">
            <WalletButton compact />
          </div>
          <AccountControl />
        </div>
      </div>
    </header>
  );
}
