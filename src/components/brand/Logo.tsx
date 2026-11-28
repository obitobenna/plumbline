import { cn } from "@/lib/cn";

/**
 * Plumbline mark — a plumb bob: an anchor bar, a true vertical line, and a
 * weighted diamond. A plumb line measures work against a fixed standard,
 * which is what Plumbline does to every agent delivery.
 * Colours come from theme tokens (--mark-a / --mark-b / --mark-core).
 */
export function LogoMark({ className, title = "Plumbline" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7", className)} role="img" aria-label={title} fill="none">
      {/* Anchor */}
      <path d="M8.5 6.5h15" stroke="var(--mark-a)" strokeWidth="3.25" strokeLinecap="round" />
      {/* The line */}
      <path d="M16 6.5v9" stroke="var(--mark-core)" strokeWidth="2.25" strokeLinecap="round" />
      {/* The bob */}
      <path d="M16 15.25 22.25 21.5 16 27.75 9.75 21.5Z" fill="var(--mark-b)" stroke="var(--mark-b)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M16 18.75 18.75 21.5 16 24.25 13.25 21.5Z" fill="var(--mark-core)" opacity="0.9" />
    </svg>
  );
}

export function Logo({ className, collapsed = false }: { className?: string; collapsed?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      {!collapsed && (
        <span className="text-[16px] font-semibold tracking-[-0.02em] text-ink" aria-hidden>
          Plumbline
        </span>
      )}
    </span>
  );
}
