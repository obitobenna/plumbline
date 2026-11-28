import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { clerkEnabled } from "@/lib/auth-config";
import type { Actor } from "@/services/disputes/actions";

/**
 * Who is performing a server action, read from the verified Clerk session.
 * Returns null when Clerk is enabled but nobody is signed in.
 * Without Clerk, actions run as an anonymous "Workspace operator".
 */
export async function getActor(): Promise<Actor | null> {
  if (!clerkEnabled) return { userId: null, userName: "Workspace operator" };
  const { userId } = await auth();
  if (!userId) return null;
  const user = await currentUser();
  const userName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.username ||
    user?.primaryEmailAddress?.emailAddress ||
    "Workspace operator";
  return { userId, userName };
}
