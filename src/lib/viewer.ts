import "server-only";
import { auth } from "@clerk/nextjs/server";
import { clerkEnabled } from "@/lib/auth-config";
import { canAccessAgreement } from "@/lib/scope";
import { isSupabaseConfigured } from "@/lib/supabase/server";

/**
 * Who is looking at the workspace, and what they may see.
 *
 *  - Demo viewers see the whole workspace, including the seeded demo data.
 *    A viewer is "demo" when their Clerk user id is listed in
 *    PLUMBLINE_DEMO_USER_IDS, when auth is not configured, or when the app
 *    runs on built-in demo data (no database).
 *  - Everyone else gets a fresh workspace: only records they created.
 *
 * Reading the session is request-time work, so callers must sit under a
 * Suspense boundary (the workspace layout provides one).
 */

export interface Viewer {
  userId: string | null;
  isDemo: boolean;
}

const DEMO_IDS = new Set(
  (process.env.PLUMBLINE_DEMO_USER_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);

export function isDemoUser(userId: string | null): boolean {
  if (!clerkEnabled || !isSupabaseConfigured()) return true;
  return userId !== null && DEMO_IDS.has(userId);
}

export async function getViewer(): Promise<Viewer> {
  if (!clerkEnabled) return { userId: null, isDemo: true };
  const { userId } = await auth();
  return { userId, isDemo: isDemoUser(userId) };
}

/** Server-side ownership check used by every action that touches an agreement. */
export function actorCanAccess(agreement: { createdBy?: string }, userId: string | null): boolean {
  return canAccessAgreement(agreement, { userId, isDemo: isDemoUser(userId) });
}

export const NO_ACCESS = { ok: false as const, error: "You don't have access to this agreement." };
