import { notFound } from "next/navigation";
import { OnboardingWizard } from "@/components/guest/OnboardingWizard";
import { findEventBySlug } from "@/lib/db/store";

export const dynamic = "force-dynamic";

export default async function JoinEventPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = findEventBySlug(slug.toLowerCase());
  if (!event) {
    notFound();
  }
  return <OnboardingWizard event={event} />;
}
