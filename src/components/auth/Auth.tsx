"use client";

import { UserButton, useAuth, useUser } from "@clerk/nextjs";
import { ShieldOff } from "lucide-react";
import Link from "next/link";
import { clerkEnabled } from "@/lib/auth-config";
import { useMounted } from "@/lib/hooks";
import { useClerkAppearance } from "./ClerkThemed";

/**
 * Clerk-aware UI that degrades cleanly when Clerk is not configured.
 * `clerkEnabled` is a build-time constant, so the hook chosen below never
 * changes between renders.
 */

function useClerkUserId() {
  return useAuth().userId ?? null;
}
function useNoUserId() {
  return null;
}
/** Current Clerk user id, or null (signed out, or auth not configured). */
export const useCurrentUserId: () => string | null = clerkEnabled ? useClerkUserId : useNoUserId;

function ClerkWelcome() {
  const { user } = useUser();
  const name = user?.firstName || user?.username;
  return <>{name ? `Welcome back, ${name}` : "Welcome back"}</>;
}
/** "Welcome back, <first name>". */
export function WelcomeTitle() {
  return clerkEnabled ? <ClerkWelcome /> : <>Welcome back</>;
}

/** Header account control: Clerk's user menu, or a notice that auth is off. */
function ClerkAccount() {
  const appearance = useClerkAppearance();
  // Clerk's UserButton only renders in the browser; a matching placeholder on
  // the server avoids a hydration mismatch.
  const mounted = useMounted();
  return (
    <div className="ml-1 grid size-9 place-items-center">
      {mounted ? (
        <UserButton appearance={{ ...appearance, elements: { avatarBox: { width: 30, height: 30 } } }} />
      ) : (
        <span className="size-[30px] rounded-full bg-tint/[0.08]" aria-hidden />
      )}
    </div>
  );
}

export function AccountControl() {
  if (clerkEnabled) return <ClerkAccount />;
  return (
    <Link
      href="/settings#account"
      title="Authentication is not configured. Add Clerk keys to require sign-in."
      className="ml-1 grid size-9 place-items-center rounded-md text-warning transition-colors hover:bg-tint/[0.05] max-sm:size-10"
      aria-label="Authentication not configured"
    >
      <ShieldOff className="size-[18px]" />
    </Link>
  );
}
