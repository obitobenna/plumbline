import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DisputeWorkspace } from "@/components/disputes/DisputeWorkspace";
import { PageTransition } from "@/components/ui/PageTransition";
import { PageSkeleton } from "@/components/ui/States";
import { getAgreement } from "@/services/agreements";
import { getDispute, listDisputeIds } from "@/services/disputes";
import { canAccessAgreement } from "@/lib/scope";
import { getViewer } from "@/lib/viewer";

export async function generateStaticParams() {
  return (await listDisputeIds()).map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/disputes/[id]">): Promise<Metadata> {
  const { id } = await params;
  const dispute = await getDispute(id);
  return { title: dispute ? `Case ${dispute.id}` : "Dispute" };
}

async function DisputeContent({ params }: { params: PageProps<"/disputes/[id]">["params"] }) {
  const { id } = await params;
  const dispute = await getDispute(id);
  if (!dispute) notFound();
  const [agreement, viewer] = await Promise.all([getAgreement(dispute.agreementId), getViewer()]);
  if (!agreement || !canAccessAgreement(agreement, viewer)) notFound();

  return (
    <PageTransition>
      <DisputeWorkspace dispute={dispute} agreement={agreement} />
    </PageTransition>
  );
}

/** URL-dependent content streams behind a skeleton so navigation stays instant. */
export default function DisputePage({ params }: PageProps<"/disputes/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DisputeContent params={params} />
    </Suspense>
  );
}
