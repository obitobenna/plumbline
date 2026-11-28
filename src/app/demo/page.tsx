import type { Metadata } from "next";
import { AuthNotConfigured, AuthShell } from "@/components/auth/AuthShell";
import { DemoSignIn } from "@/components/auth/DemoSignIn";
import { clerkEnabled } from "@/lib/auth-config";

export const metadata: Metadata = { title: "Live demo" };

export default function DemoPage() {
  return (
    <AuthShell title="Opening the live demo" subtitle="No account needed — you'll be signed in to a sample workspace.">
      {clerkEnabled ? <DemoSignIn /> : <AuthNotConfigured />}
    </AuthShell>
  );
}
