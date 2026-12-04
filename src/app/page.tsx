import { validateEventPin } from "@/app/actions/wedding";
import { MinimalLanding } from "@/components/landing/MinimalLanding";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ pin?: string }>;
}) {
  const { pin } = await searchParams;
  const cleanPin = pin?.replace(/\D/g, "").slice(0, 6) ?? "";

  let initialEvent = null;
  let initialError: string | null = null;

  if (cleanPin.length === 6) {
    const res = await validateEventPin(cleanPin);
    if (res.ok) {
      initialEvent = res.event;
    } else {
      initialError = res.error;
    }
  }

  return (
    <MinimalLanding
      initialPin={cleanPin}
      initialEvent={initialEvent}
      initialError={initialError}
    />
  );
}
