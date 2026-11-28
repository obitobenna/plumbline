import { ArrowLeft } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-6">
      <div className="ledger-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_50%_50%_at_50%_50%,black,transparent)]" aria-hidden />
      <div className="relative text-center">
        <LogoMark className="mx-auto size-10" />
        <p className="num mt-6 font-mono text-xs text-ink-3">404 · NOT FOUND</p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-ink">No record at this address</h1>
        <p className="mx-auto mt-2 max-w-sm text-[13px] leading-5 text-ink-2">
          The agreement, case or page you are looking for does not exist in this workspace.
        </p>
        <ButtonLink href="/dashboard" variant="secondary" className="mt-6">
          <ArrowLeft /> Back to dashboard
        </ButtonLink>
      </div>
    </div>
  );
}
