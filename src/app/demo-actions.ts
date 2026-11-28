"use server";

import { clerkClient } from "@clerk/nextjs/server";
import { clerkEnabled } from "@/lib/auth-config";

/**
 * One-click demo access. Mints a single-use Clerk sign-in token for the demo
 * account (the first id in PLUMBLINE_DEMO_USER_IDS). The token expires in two
 * minutes and is redeemed immediately by /demo, so it cannot be shared or reused.
 */

export type DemoTokenResult = { ok: true; token: string } | { ok: false; error: string };

export async function createDemoSignInTokenAction(): Promise<DemoTokenResult> {
  if (!clerkEnabled) return { ok: false, error: "Authentication is not configured, so the workspace is already open." };
  const demoUserId = (process.env.PLUMBLINE_DEMO_USER_IDS ?? "").split(",").map((s) => s.trim()).find(Boolean);
  if (!demoUserId) return { ok: false, error: "The demo account is not configured yet." };
  try {
    const client = await clerkClient();
    const { token } = await client.signInTokens.createSignInToken({ userId: demoUserId, expiresInSeconds: 120 });
    return { ok: true, token };
  } catch (err) {
    console.error(err);
    return { ok: false, error: "The demo session could not be started. Please try again." };
  }
}
