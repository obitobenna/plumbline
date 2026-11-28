import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function StatCard({
  label,
  value,
  unit,
  detail,
  icon,
  emphasis = false,
  className,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  detail?: ReactNode;
  icon?: ReactNode;
  emphasis?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg bg-base px-4 py-4 shadow-card ring-1 ring-inset ring-line sm:px-5",
        emphasis && "bg-[linear-gradient(160deg,rgb(139_92_246/0.10),transparent_55%)] ring-accent/20",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] text-ink-2">{label}</p>
        {icon && <span className="text-ink-3 [&_svg]:size-4">{icon}</span>}
      </div>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="num text-[26px] font-semibold leading-none tracking-tight text-ink sm:text-[28px]">{value}</span>
        {unit && <span className="text-[13px] font-medium text-ink-3">{unit}</span>}
      </p>
      {detail && <div className="mt-2.5 text-xs text-ink-3">{detail}</div>}
    </div>
  );
}
