import { redirect } from "next/navigation";
import { getGuestAppState } from "@/app/actions/wedding";
import { GuestApp } from "@/components/guest/GuestApp";

export const dynamic = "force-dynamic";

export default async function GuestAppPage({
  searchParams,
}: {
  searchParams: Promise<{ pin?: string }>;
}) {
  const [{ pin }, initialData] = await Promise.all([
    searchParams,
    getGuestAppState(),
  ]);

  if (initialData.phase === "pin_otp") {
    redirect(pin ? `/?pin=${encodeURIComponent(pin)}` : "/");
  }

  return <GuestApp initialData={initialData} />;
}
