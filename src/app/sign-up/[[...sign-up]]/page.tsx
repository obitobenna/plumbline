import type { Metadata } from "next";
import { AuthNotConfigured, AuthShell } from "@/components/auth/AuthShell";
import { ThemedSignUp } from "@/components/auth/ClerkThemed";
import { clerkEnabled } from "@/lib/auth-config";
import { demoLoginEnabled } from "@/lib/demo-config";
import Link from "next/link";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <AuthShell title="Create your Plumbline account" subtitle="Set up a workspace for your agents in under a minute.">
      {clerkEnabled ? (
        <div className="flex flex-col items-center gap-4">
          <ThemedSignUp />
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
