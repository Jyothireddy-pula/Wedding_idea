"use client";

import { HeartHandshake, UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { switchDemoRoleAction } from "@/app/actions/wedding";

export function DemoSwitcher({
  currentRole,
}: {
  currentRole: "guest" | "planner";
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleSwitch = (role: "guest" | "planner") => {
    if (role === currentRole || isPending) return;
    startTransition(async () => {
      const res = await switchDemoRoleAction(role);
      if (res.ok) {
        router.push(res.redirectTo);
        router.refresh();
      }
    });
  };

  return (
    <div
      aria-label="1-Click Demo Switcher"
      className="no-print inline-flex items-center rounded-full border border-gold/60 bg-white p-0.5 shadow-sm"
    >
      <button
        type="button"
        disabled={isPending}
        onClick={() => handleSwitch("guest")}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
          currentRole === "guest"
            ? "bg-maroon text-gold"
            : "text-stone-600 hover:text-maroon"
        }`}
      >
        <UserCheck className="h-3 w-3" />
        Guest
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => handleSwitch("planner")}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
          currentRole === "planner"
            ? "bg-maroon text-gold"
            : "text-stone-600 hover:text-maroon"
        }`}
      >
        <HeartHandshake className="h-3 w-3" />
        Planner
      </button>
    </div>
  );
}
