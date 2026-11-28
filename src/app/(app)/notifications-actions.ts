"use server";

import { getActor } from "@/lib/actor";
import { loadWorkspace } from "@/lib/workspace";
import { getNotificationsFor, markNotificationsRead } from "@/services/activity";
import type { Notification } from "@/types/domain";

/**
 * Notifications are per-user, so they are loaded by the browser after the
 * (static) page shell renders, rather than baked into the prerendered layout.
 */

export async function loadNotificationsAction(): Promise<Notification[]> {
  const actor = await getActor();
  if (!actor) return [];
  try {
    const { viewer, agreements, disputes } = await loadWorkspace();
    return await getNotificationsFor(actor.userId, {
      isDemo: viewer.isDemo,
      agreementIds: agreements.map((a) => a.id),
      disputeIds: disputes.map((d) => d.id),
    });
  } catch (err) {
    console.error(err);
    return [];
  }
}

export async function markNotificationsReadAction(eventIds: string[]): Promise<{ ok: boolean }> {
  const actor = await getActor();
  if (!actor) return { ok: false };
  try {
    await markNotificationsRead(actor.userId, eventIds.slice(0, 100));
    return { ok: true };
  } catch (err) {
    console.error(err);
    return { ok: false };
  }
}
