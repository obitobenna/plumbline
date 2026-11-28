import { Card, CardHeader } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import type { TimelineEvent } from "@/types/domain";
import { PARTY } from "./party";

const ACTOR = {
  buyer: PARTY.buyer,
  worker: PARTY.worker,
  pact: PARTY.pact,
  system: { label: "System", bar: "bg-ink-4", text: "text-ink-3" },
  operator: { label: "Operator", bar: "bg-ink", text: "text-ink" },
};

export function DisputeTimeline({ events }: { events: TimelineEvent[] }) {
  return (
    <Card>
      <CardHeader title="Case timeline" description="All events, oldest first" />
      <ol className="border-t border-line px-5 py-5">
        {events.map((e, i) => {
          const a = ACTOR[e.actor];
          return (
            <li key={e.id} className="relative grid grid-cols-[92px_16px_1fr] gap-3 pb-5 last:pb-0 sm:grid-cols-[120px_16px_1fr]">
              <time className="num pt-px text-right text-[11px] leading-5 text-ink-3" dateTime={e.at}>
                {formatDateTime(e.at)}
              </time>
              <span className="relative flex justify-center">
                <span className={cn("relative z-10 mt-1.5 size-2.5 rounded-full ring-4 ring-base", a.bar)} />
                {i < events.length - 1 && <span className="absolute top-3 bottom-[-20px] w-px bg-line-2" aria-hidden />}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-medium leading-5 text-ink">{e.label}</p>
                <p className="mt-0.5 text-xs text-ink-3">
                  <span className={a.text}>{e.actor === "operator" && e.userName ? e.userName : a.label}</span>
                  {e.detail && <> · {e.detail}</>}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
