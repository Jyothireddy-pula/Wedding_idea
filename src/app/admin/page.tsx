import { getAdminDashboardState } from "@/app/actions/wedding";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const initialData = await getAdminDashboardState();
  return <AdminDashboard initialData={initialData} />;
}
