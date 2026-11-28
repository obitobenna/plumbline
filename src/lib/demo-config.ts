import "server-only";
import { clerkEnabled } from "@/lib/auth-config";

/** One-click demo access is available once a demo account id is configured. */
export function demoLoginEnabled(): boolean {
  return clerkEnabled && Boolean((process.env.PLUMBLINE_DEMO_USER_IDS ?? "").trim());
}
