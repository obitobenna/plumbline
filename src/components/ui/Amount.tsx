import { cn } from "@/lib/cn";
import { formatUsdc } from "@/lib/format";

/** USDC amount with tabular figures and a muted unit. */
export function Amount({
  value,
  className,
  unitClassName,
  unit = true,
}: {
  value: number;
  className?: string;
  unitClassName?: string;
  unit?: boolean;
}) {
  return (
    <span className={cn("num whitespace-nowrap", className)}>
      {formatUsdc(value)}
      {unit && <span className={cn("ml-1 text-[0.8em] font-normal text-ink-3", unitClassName)}>USDC</span>}
    </span>
  );
}

/** Monospaced identifier (agreement, dispute, wallet). */
export function Mono({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("num font-mono text-[0.92em] tracking-tight", className)}>{children}</span>;
}
