"use client";

import { useClerk, useSignIn } from "@clerk/nextjs";
import { CircleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createDemoSignInTokenAction } from "@/app/demo-actions";
import { ButtonLink } from "@/components/ui/Button";
import { Notice, Spinner } from "@/components/ui/States";

/** Redeems a one-time demo ticket and opens the demo workspace. */
export function DemoSignIn() {
  const { signIn } = useSignIn();
  const clerk = useClerk();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState("Preparing your demo session…");

  useEffect(() => {
    if (!signIn || !clerk.loaded || started.current) return;
    started.current = true;
    void (async () => {
      try {
        if (clerk.user) {
          setStep("Signing out of your current account…");
          await clerk.signOut();
        }
        setStep("Opening the demo workspace…");
        const r = await createDemoSignInTokenAction();
        if (!r.ok) throw new Error(r.error);
        const { error: ticketError } = await signIn.ticket({ ticket: r.token });
        if (ticketError) throw new Error(ticketError.message || "The demo ticket was rejected.");
        if (signIn.status !== "complete") throw new Error("The demo sign-in did not complete.");
        const { error: finalizeError } = await signIn.finalize();
        if (finalizeError) throw new Error(finalizeError.message || "Could not start the demo session.");
        window.location.replace("/dashboard");
      } catch (e) {
        setError(e instanceof Error ? e.message : "The demo session could not be started.");
      }
    })();
  }, [signIn, clerk]);

  if (error) {
    return (
      <div className="w-full max-w-[400px] space-y-4">
        <Notice icon={<CircleAlert />} title="Couldn't open the demo">
          {error}
        </Notice>
        <div className="flex gap-2">
          <ButtonLink href="/demo" variant="primary" className="flex-1">
            Try again
          </ButtonLink>
          <ButtonLink href="/sign-up" variant="secondary" className="flex-1">
            Create an account
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-[400px] flex-col items-center rounded-xl bg-raised px-8 py-10 text-center shadow-pop ring-1 ring-inset ring-line-2" role="status">
      <Spinner className="size-6 text-accent-ink" />
      <p className="mt-4 text-sm font-medium text-ink">{step}</p>
      <p className="mt-1 text-xs text-ink-3">One-time, password-free access to a workspace filled with sample data.</p>
    </div>
  );
}
