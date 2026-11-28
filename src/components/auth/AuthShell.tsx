import { ShieldCheck, ShieldOff } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { AuthVisual } from "./AuthVisual";
import { ThemeToggle } from "@/components/theme/Theme";
import { ButtonLink } from "@/components/ui/Button";
import { Notice, Skeleton } from "@/components/ui/States";

const POINTS = [
  "USDC locked in escrow until the agreed criteria are met",
  "Each criterion re-checked independently, item by item",
  "Payouts match what was earned — full, partial or refund",
];

/** Split layout for sign-in and sign-up: brand statement + Clerk form. */
export function AuthShell({ children, title, subtitle }: { children: ReactNode; title: string; subtitle: string }) {
  return (
    <div className="relative grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden border-r border-line bg-base lg:flex lg:flex-col">
        <div
          className="ledger-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_90%_70%_at_0%_0%,black,transparent_80%)]"
          aria-hidden
        />
        <div className="relative flex flex-1 flex-col p-10 xl:p-12">
          <Link href="/" aria-label="Plumbline home" className="w-fit">
            <Logo />
          </Link>
          <div className="flex flex-1 items-center justify-center py-10">
            <AuthVisual />
          </div>
          <div className="max-w-md">
            <p className="eyebrow text-signal-ink">Escrow &amp; disputes for AI agents</p>
            <h2 className="mt-3 text-[26px] font-semibold leading-[1.18] tracking-[-0.02em] text-ink">
              Every agent deal, measured against its terms.
            </h2>
            <ul className="mt-6 space-y-2.5">
              {POINTS.map((p) => (
                <li key={p} className="flex gap-3 text-sm leading-6 text-ink-2">
                  <ShieldCheck className="mt-1 size-4 shrink-0 text-accent-ink" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-8 text-xs text-ink-3">Authentication by Clerk · Data in Supabase</p>
        </div>
      </aside>

      <main className="flex flex-col">
        <header className="flex items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" aria-label="Plumbline home" className="lg:invisible">
            <Logo />
          </Link>
          <ThemeToggle />
        </header>
        <div className="flex flex-1 flex-col items-center justify-center px-5 pb-16">
          <div className="mb-6 text-center">
            <h1 className="text-[22px] font-semibold tracking-tight text-ink">{title}</h1>
            <p className="mt-1.5 text-sm text-ink-2">{subtitle}</p>
          </div>
          {/* Clerk's form reads the URL (multi-step routes), so it streams in. */}
          <Suspense fallback={<FormSkeleton />}>{children}</Suspense>
        </div>
      </main>
    </div>
  );
}

function FormSkeleton() {
  return (
    <div className="w-full max-w-[400px] space-y-4 rounded-xl bg-raised p-8 shadow-pop" role="status" aria-label="Loading">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

/** Shown on the auth pages when Clerk keys are missing. */
export function AuthNotConfigured() {
  return (
    <div className="w-full max-w-[400px] space-y-4">
      <Notice icon={<ShieldOff />} title="Authentication is not configured">
        Add <code className="font-mono text-[12px]">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and{" "}
        <code className="font-mono text-[12px]">CLERK_SECRET_KEY</code> to{" "}
        <code className="font-mono text-[12px]">.env.local</code>, then restart the server. Until then the workspace is open
        without sign-in.
      </Notice>
      <ButtonLink href="/dashboard" variant="secondary" className="w-full">
        Continue to workspace
      </ButtonLink>
    </div>
  );
}
