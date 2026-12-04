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
  return <GuestApp initialData={initialData} initialPin={pin ?? ""} />;
}
