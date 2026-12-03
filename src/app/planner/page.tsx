import { getPlannerDashboardAction } from "@/app/actions/wedding";
import { PlannerDashboard } from "@/components/planner/PlannerDashboard";

export const dynamic = "force-dynamic";

export default async function PlannerPage() {
  const initialData = await getPlannerDashboardAction();
  return <PlannerDashboard initialData={initialData} />;
}
