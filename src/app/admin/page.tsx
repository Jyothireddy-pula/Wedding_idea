import { redirect } from "next/navigation";
import { getAdminDashboardState } from "@/app/actions/wedding";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const initialData = await getAdminDashboardState();
  if (!initialData) {
    redirect("/admin/login?error=unauthorized");
  }
  return <AdminDashboard initialData={initialData} />;
}
