"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { PopoverPanel, usePopover } from "@/components/ui/Dropdown";
import { cn } from "@/lib/cn";
import {
  LIGHT_MEDIA,
  THEME_KEY,
  applyTheme,
  readThemePref,
  subscribeTheme,
  type ResolvedTheme,
  type ThemePref,
} from "@/lib/theme";

export const THEME_OPTIONS: { value: ThemePref; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/** Current preference and resolved theme, kept in sync across tabs and OS changes. */
export function useTheme() {
  const pref = useSyncExternalStore(subscribeTheme, readThemePref, () => "system" as ThemePref);
  const resolved = useSyncExternalStore<ResolvedTheme>(
    subscribeTheme,
    () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"),
    () => "dark",
  );
  return { pref, resolved, setPref: (p: ThemePref) => applyTheme(p) };
}

/**
 * Mounted once in the root layout. Follows OS changes while the preference is
 * "system", and picks up changes made in another tab.
 */
export function ThemeSync() {
  useEffect(() => {
    const mql = window.matchMedia(LIGHT_MEDIA);
    const onOs = () => {
      if (readThemePref() === "system") applyTheme("system");
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== THEME_KEY) return;
      const v = e.newValue;
      applyTheme(v === "light" || v === "dark" ? v : "system");
    };
    mql.addEventListener("change", onOs);
    window.addEventListener("storage", onStorage);
    return () => {
      mql.removeEventListener("change", onOs);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return null;
}

/** Header control: icon button with a Light / Dark / System menu. */
export function ThemeToggle({ className }: { className?: string }) {
  const { pref, resolved, setPref } = useTheme();
  const { open, setOpen, rootRef } = usePopover();
  const Icon = resolved === "light" ? Sun : Moon;

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Theme: ${pref}`}
        className="grid size-9 place-items-center rounded-md text-ink-2 transition-colors hover:bg-tint/[0.05] hover:text-ink max-sm:size-10"
      >
        <Icon className="size-[18px]" />
      </button>
      <PopoverPanel open={open} align="end" className="min-w-40" role="menu">
        {THEME_OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="menuitemradio"
            aria-checked={pref === o.value}
            onClick={() => {
              setPref(o.value);
              setOpen(false);
            }}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-tint/[0.06]",
              pref === o.value ? "text-ink" : "text-ink-2",
            )}
          >
            <o.icon className="size-4 text-ink-3" aria-hidden />
            <span className="flex-1">{o.label}</span>
            {pref === o.value && <Check className="size-3.5 text-accent-ink" aria-hidden />}
          </button>
        ))}
      </PopoverPanel>
    </div>
  );
}

/** Settings control: three preview tiles. */
export function ThemePicker() {
  const { pref, setPref } = useTheme();
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2.5 sm:gap-3">
      {THEME_OPTIONS.map((o) => {
        const active = pref === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setPref(o.value)}
            className={cn(
              "group overflow-hidden rounded-lg text-left ring-1 ring-inset transition-shadow",
              active ? "ring-2 ring-accent" : "ring-line-2 hover:ring-line-3",
            )}
          >
            <ThemePreview kind={o.value} />
            <span className="flex items-center gap-2 border-t border-line px-3 py-2.5">
              <o.icon className="size-3.5 text-ink-3" aria-hidden />
              <span className="flex-1 text-[13px] text-ink">{o.label}</span>
              <span
                className={cn(
                  "grid size-4 place-items-center rounded-full ring-1 ring-inset",
                  active ? "bg-accent ring-accent" : "ring-line-3",
                )}
              >
                {active && <span className="size-1.5 rounded-full bg-white" />}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Miniature app window drawn in fixed colours so each tile shows its own theme. */
function ThemePreview({ kind }: { kind: ThemePref }) {
  const pane = (light: boolean) => {
    const c = light
      ? { bg: "#F5F6F8", side: "#FFFFFF", card: "#FFFFFF", line: "rgba(15,23,42,.10)", ink: "#0B1220", mute: "#D0D5DD", acc: "#7C4DF0" }
      : { bg: "#080B12", side: "#0D121C", card: "#121A27", line: "rgba(255,255,255,.08)", ink: "#F5F7FA", mute: "#2A3445", acc: "#8B5CF6" };
    return (
      <div className="flex h-full" style={{ background: c.bg }}>
        <div className="w-[26%] space-y-1 p-1.5" style={{ background: c.side, borderRight: `1px solid ${c.line}` }}>
          <div className="h-1.5 w-3/4 rounded-sm" style={{ background: c.acc }} />
          <div className="h-1 w-full rounded-sm" style={{ background: c.mute }} />
          <div className="h-1 w-5/6 rounded-sm" style={{ background: c.mute }} />
        </div>
        <div className="flex-1 space-y-1.5 p-2">
          <div className="h-1.5 w-1/2 rounded-sm" style={{ background: c.ink }} />
          <div className="grid grid-cols-2 gap-1">
            <div className="h-5 rounded-sm" style={{ background: c.card, border: `1px solid ${c.line}` }} />
            <div className="h-5 rounded-sm" style={{ background: c.card, border: `1px solid ${c.line}` }} />
          </div>
          <div className="h-3 rounded-sm" style={{ background: c.card, border: `1px solid ${c.line}` }} />
        </div>
      </div>
    );
  };
  return (
    <div className="relative h-[72px] sm:h-20" aria-hidden>
      {kind === "system" ? (
        <div className="grid h-full grid-cols-2">
          <div className="overflow-hidden">{pane(true)}</div>
          <div className="overflow-hidden">{pane(false)}</div>
        </div>
      ) : (
        pane(kind === "light")
      )}
    </div>
  );
}
