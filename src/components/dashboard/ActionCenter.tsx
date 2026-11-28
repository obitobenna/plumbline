"use client";

import {
  ArrowUpRight,
  BadgeCheck,
  MessageSquareWarning,
  Trash2,
  CircleDollarSign,
  FilePlus2,
  FileSearch,
  Gavel,
  Landmark,
  PackageCheck,
  Scale,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { ProvenanceBadge } from "@/components/ui/Badge";
import { Tabs } from "@/components/ui/Tabs";
import { cn } from "@/lib/cn";
import { formatUsdc } from "@/lib/format";
import { RelativeTime } from "@/components/ui/Time";
import type { ActivityItem, ActivityKind, PendingAction } from "@/types/domain";

const URGENCY = {
  high: "bg-danger",
  medium: "bg-warning",
  low: "bg-ink-3",
};

const ACTIVITY_ICON: Record<ActivityKind, typeof Scale> = {
  agreement_created: FilePlus2,
  agreement_deleted: Trash2,
  verdict_approved: BadgeCheck,
  objection_filed: MessageSquareWarning,
  agreement_funded: Landmark,
  delivery_submitted: PackageCheck,
  dispute_opened: Scale,
  verdict_proposed: Gavel,
  settlement_executed: CircleDollarSign,
  evidence_submitted: FileSearch,
};

/** Pending actions + activity feed, tabbed to keep the dashboard calm. */
export function ActionCenter({ actions, activity, demo = false }: { actions: PendingAction[]; activity: ActivityItem[]; demo?: boolean }) {
  const [tab, setTab] = useState<"actions" | "activity">("actions");

  return (
    <Card className="flex flex-col">
      <div className="px-3 pt-1">
        <Tabs
          ariaLabel="Action center"
          value={tab}
          onChange={setTab}
          items={[
            { value: "actions", label: "Needs your action", count: actions.length },
            { value: "activity", label: "Activity" },
          ]}
          className="border-b-0"
        />
      </div>
      <div className="h-px bg-line" />

      {tab === "actions" ? (
        <ul className="flex-1 divide-y divide-line">
          {actions.map((a) => (
            <li key={a.id}>
              <Link href={a.href} className="group flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-tint/[0.025]">
                <span className={cn("mt-[7px] size-1.5 shrink-0 rounded-full", URGENCY[a.urgency])} aria-label={`${a.urgency} urgency`} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-ink">{a.title}</span>
                  <span className="num mt-0.5 block truncate text-xs text-ink-3">{a.detail}</span>
                </span>
                {a.dueAt && (
                  <RelativeTime at={a.dueAt} className="num mt-px shrink-0 text-[11px] text-ink-3" />
                )}
                <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 text-ink-4 transition-colors group-hover:text-ink-2" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <ol className="relative flex-1 px-5 py-3">
          {activity.map((item, i) => {
            const Icon = ACTIVITY_ICON[item.kind];
            const href = item.disputeId ? `/disputes/${item.disputeId}` : item.agreementId ? `/agreements/${item.agreementId}` : "#";
            return (
              <li key={item.id} className="relative flex gap-3 pb-3.5 last:pb-1">
                {i < activity.length - 1 && <span className="absolute left-[13px] top-7 bottom-0 w-px bg-line" aria-hidden />}
                <span className="grid size-[27px] shrink-0 place-items-center rounded-md bg-tint/[0.03] text-ink-2 ring-1 ring-inset ring-line">
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <Link href={href} className="min-w-0 flex-1 rounded-sm pt-0.5 hover:[&_.t]:text-ink">
                  <span className="t block text-[13px] leading-5 text-ink-2 transition-colors">{item.title}</span>
                  <span className="num mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-ink-3">
                    <RelativeTime at={item.at} />
                    {item.amount !== undefined && <span>· {formatUsdc(item.amount)} USDC</span>}
                    {item.userName && <span>· {item.userName}</span>}
                    {item.provenance === "simulated" && <span className="text-warning">· simulated</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      <div className="flex items-center justify-between border-t border-line px-5 py-2.5">
        <span className="text-[11px] text-ink-3">Times shown in UTC</span>
        {demo && <ProvenanceBadge provenance="demo" />}
      </div>
    </Card>
  );
}
