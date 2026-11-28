import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      <div className="relative mb-4">
        <div className="absolute -inset-3 rounded-2xl border border-dashed border-line-2" aria-hidden />
        <div className="relative grid size-11 place-items-center rounded-xl bg-raised text-ink-2 ring-1 ring-inset ring-line-2 [&_svg]:size-5">
          {icon}
        </div>
      </div>
      <h3 className="mt-2 text-sm font-medium text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-[13px] leading-5 text-ink-3">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-md", className)} aria-hidden />;
}

/** Page-level loading placeholder shaped like a typical Plumbline page. */
export function PageSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading">
      <div className="space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-7 w-64" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-lg" />
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4 animate-spin", className)} fill="none" aria-hidden>
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" />
      <path d="M14.25 8A6.25 6.25 0 0 0 8 1.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function ProgressBar({
  value,
  tone = "accent",
  className,
  label,
}: {
  value: number;
  tone?: "accent" | "signal" | "success" | "warning";
  className?: string;
  label: string;
}) {
  const colors = { accent: "bg-accent", signal: "bg-signal", success: "bg-success", warning: "bg-warning" };
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className={cn("h-1.5 overflow-hidden rounded-full bg-tint/[0.06]", className)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-700", colors[tone])} style={{ width: `${value * 100}%` }} />
    </div>
  );
}

/** Inline notice used for honesty disclosures (demo / simulated / not connected). */
export function Notice({
  icon,
  title,
  children,
  tone = "warning",
  className,
  action,
}: {
  icon: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  tone?: "warning" | "info" | "neutral" | "signal";
  className?: string;
  action?: ReactNode;
}) {
  const tones = {
    warning: "bg-warning/[0.06] ring-warning/20 [&_.notice-icon]:text-warning",
    info: "bg-info/[0.06] ring-info/20 [&_.notice-icon]:text-info",
    signal: "bg-signal/[0.05] ring-signal/20 [&_.notice-icon]:text-signal-ink",
    neutral: "bg-tint/[0.03] ring-line-2 [&_.notice-icon]:text-ink-2",
  };
  return (
    <div className={cn("flex gap-3 rounded-lg px-3.5 py-3 ring-1 ring-inset", tones[tone], className)}>
      <span className="notice-icon mt-px shrink-0 [&_svg]:size-4">{icon}</span>
      <div className="min-w-0 flex-1 text-[13px] leading-5">
        <p className="font-medium text-ink">{title}</p>
        {children && <div className="mt-0.5 text-ink-2">{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}
