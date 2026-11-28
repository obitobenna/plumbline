import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { activityFeed, notifications as demoNotifications } from "@/data/demo/activity";
import { formatUsdc } from "@/lib/format";
import { assertOk, getSupabase, isSupabaseConfigured } from "@/lib/supabase/server";
import { toActivity, type ActivityRow } from "@/services/db/rows";
import type { ActivityItem, ActivityKind, Notification } from "@/types/domain";

/**
 * Activity feed and notifications.
 * The feed is the append-only `activity_events` table; notifications are the
 * recent feed seen from one user's point of view, with per-user read state.
 */

export const ACTIVITY_TAG = "activity";

export async function listActivity(limit = 8): Promise<ActivityItem[]> {
  "use cache";
  cacheTag(ACTIVITY_TAG);
  cacheLife("minutes");

  if (!isSupabaseConfigured()) return activityFeed.slice(0, limit);
  const rows = assertOk(
    await getSupabase().from("activity_events").select("*").order("created_at", { ascending: false }).limit(limit),
    "list activity",
  ) as ActivityRow[];
  return rows.map(toActivity);
}

export interface ActivityInput {
  kind: ActivityKind;
  title: string;
  agreementId?: string;
  disputeId?: string;
  amount?: number;
  userId: string | null;
  userName: string;
}

/** Appends to the feed. Used by actions that are not database functions. */
export async function recordActivity(e: ActivityInput): Promise<void> {
  const res = await getSupabase().from("activity_events").insert({
    kind: e.kind,
    title: e.title,
    agreement_id: e.agreementId ?? null,
    dispute_id: e.disputeId ?? null,
    amount: e.amount ?? null,
    user_id: e.userId,
    user_name: e.userName,
  });
  if (res.error) throw new Error(`Supabase record activity failed: ${res.error.message}`);
}

/* ───────────────────────────── Notifications ───────────────────────────── */

const NOTIFY_KIND: Record<ActivityKind, Notification["kind"]> = {
  agreement_created: "agreement",
  agreement_funded: "agreement",
  agreement_deleted: "agreement",
  delivery_submitted: "agreement",
  dispute_opened: "dispute",
  evidence_submitted: "dispute",
  verdict_proposed: "dispute",
  verdict_approved: "dispute",
  objection_filed: "dispute",
  settlement_executed: "settlement",
};

function toNotification(a: ActivityItem, unread: boolean): Notification {
  const ref = a.disputeId ?? a.agreementId;
  const parts = [a.userName ? `By ${a.userName}` : null, ref, a.amount !== undefined ? `${formatUsdc(a.amount)} USDC` : null];
  return {
    id: a.id,
    title: a.title,
    body: parts.filter(Boolean).join(" · "),
    at: a.at,
    href: a.disputeId ? `/disputes/${a.disputeId}` : a.agreementId && a.kind !== "agreement_deleted" ? `/agreements/${a.agreementId}` : "/dashboard",
    kind: NOTIFY_KIND[a.kind],
    unread,
  };
}

/** Readers without a Clerk session share one read-state bucket. */
const readerKey = (userId: string | null) => userId ?? "anonymous";

/**
 * Recent activity by other people, newest first, with this user's read state.
 * Not cached: it depends on who is asking.
 */
export async function getNotificationsFor(
  userId: string | null,
  scope: { isDemo: boolean; agreementIds: string[]; disputeIds: string[] },
  limit = 12,
): Promise<Notification[]> {
  if (!isSupabaseConfigured()) return demoNotifications;

  const db = getSupabase();
  let query = db.from("activity_events").select("*").order("created_at", { ascending: false }).limit(100);
  if (userId) query = query.or(`user_id.is.null,user_id.neq.${userId}`);
  let rows = assertOk(await query, "list notifications") as ActivityRow[];
  // Everyone — demo viewers included — is notified only about records they can see.
  {
    const a = new Set(scope.agreementIds);
    const d = new Set(scope.disputeIds);
    rows = rows.filter((r) => (r.agreement_id && a.has(r.agreement_id)) || (r.dispute_id && d.has(r.dispute_id))).slice(0, limit);
  }
  if (rows.length === 0) return [];

  const reads = assertOk(
    await db
      .from("notification_reads")
      .select("event_id")
      .eq("user_id", readerKey(userId))
      .in("event_id", rows.map((r) => r.id)),
    "list notification reads",
  ) as { event_id: string }[];
  const read = new Set(reads.map((r) => r.event_id));
  return rows.map(toActivity).map((a) => toNotification(a, !read.has(a.id)));
}

export async function markNotificationsRead(userId: string | null, eventIds: string[]): Promise<void> {
  if (!isSupabaseConfigured() || eventIds.length === 0) return;
  const res = await getSupabase()
    .from("notification_reads")
    .upsert(
      eventIds.map((event_id) => ({ user_id: readerKey(userId), event_id })),
      { onConflict: "user_id,event_id", ignoreDuplicates: true },
    );
  if (res.error) throw new Error(`Supabase mark read failed: ${res.error.message}`);
}
