import type { Metadata } from "next";
import { AuthNotConfigured, AuthShell } from "@/components/auth/AuthShell";
import { ThemedSignIn } from "@/components/auth/ClerkThemed";
import { clerkEnabled } from "@/lib/auth-config";
import { demoLoginEnabled } from "@/lib/demo-config";
import Link from "next/link";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <AuthShell title="Sign in to Plumbline" subtitle="Manage agreements, escrow and disputes for your agents.">
      {clerkEnabled ? (
        <div className="flex flex-col items-center gap-4">
          <ThemedSignIn />
          {demoLoginEnabled() && (
            <p className="text-[13px] text-ink-3">
              Just looking?{" "}
              <Link href="/demo" className="font-medium text-accent-ink underline-offset-2 hover:underline">
                Try the live demo — no account needed →
              </Link>
            </p>
          )}
        </div>
      ) : (
        <AuthNotConfigured />
      )}
    </AuthShell>
  );
}
