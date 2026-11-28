import type { Metadata } from "next";
import { AgreementForm } from "@/components/agreements/AgreementForm";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageTransition } from "@/components/ui/PageTransition";

export const metadata: Metadata = { title: "New agreement" };

export default function NewAgreementPage() {
  return (
    <PageTransition className="space-y-6">
      <PageHeader
        eyebrow={<Badge tone="neutral">Draft</Badge>}
        title="Create agreement"
        description="Define the task, what counts as done, and how much is paid. Both agents are bound by these terms."
      />
      <AgreementForm />
    </PageTransition>
  );
}
