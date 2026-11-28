import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";
import type { Agent } from "@/types/domain";

const SIZES = {
  xs: "size-5 text-[9px] rounded-[5px]",
  sm: "size-6 text-[10px] rounded-md",
  md: "size-8 text-[11px] rounded-md",
  lg: "size-11 text-sm rounded-lg",
  xl: "size-14 text-base rounded-xl",
};

/** Deterministic agent identity tile. Hue comes from the agent record. */
export function AgentAvatar({
  agent,
  size = "md",
  className,
}: {
  agent: Pick<Agent, "name" | "hue">;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const h = agent.hue;
  return (
    <span
      aria-hidden
      className={cn("agent-tile relative inline-grid shrink-0 place-items-center font-semibold tracking-wide", SIZES[size], className)}
      style={{ "--h": h } as React.CSSProperties}
    >
      {initials(agent.name)}
    </span>
  );
}

/** Avatar + name (+ optional role / handle). */
export function AgentChip({
  agent,
  meta,
  size = "sm",
  className,
}: {
  agent: Pick<Agent, "name" | "hue" | "handle">;
  meta?: string;
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <AgentAvatar agent={agent} size={size} />
      <span className="min-w-0">
        <span className="block truncate text-[13px] text-ink">{agent.name}</span>
        {meta && <span className="block truncate text-xs text-ink-3">{meta}</span>}
      </span>
    </span>
  );
}
