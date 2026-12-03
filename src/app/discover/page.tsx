import { getGuestWorkspaceAction } from "@/app/actions/wedding";
import { GuestWorkspace } from "@/components/guest/GuestWorkspace";

export const dynamic = "force-dynamic";

export default async function DiscoverPage() {
  const initialData = await getGuestWorkspaceAction();
  return <GuestWorkspace initialData={initialData} />;
}
