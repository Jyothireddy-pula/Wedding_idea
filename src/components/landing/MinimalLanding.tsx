"use client";

import { HeartHandshake, Sparkles, UserCheck, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { enterDemoGuestAction } from "@/app/actions/wedding";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { APP_CONFIG } from "@/lib/config/app";
import { DEMO_CREDENTIALS } from "@/lib/seed";

export function MinimalLanding() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleDemoGuest = () => {
    startTransition(async () => {
      const res = await enterDemoGuestAction();
      if (res.ok) router.push(res.redirectTo);
    });
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-between px-5 py-10">
      <div className="space-y-7">
        <header className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-maroon text-gold shadow-sm">
            <Sparkles className="h-6 w-6" />
          </div>
          <Badge variant="gold" className="mx-auto">
            QR-Gated Wedding Matchmaking
          </Badge>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-charcoal">
            {APP_CONFIG.appName}
          </h1>
          <p className="text-sm leading-relaxed text-stone-600">
            Exclusive matchmaking for guests attending the same Indian wedding.
            Private, festive, and auto-expires after the celebration.
          </p>
        </header>

        {/* Two Clear Entry Buttons */}
        <Card className="space-y-3 p-5">
          <Link href="/app" className="block">
            <Button size="lg" className="w-full">
              <Users className="h-5 w-5" />
              I&apos;m a Wedding Guest
            </Button>
          </Link>

          <Link href="/admin" className="block">
            <Button variant="outline" size="lg" className="w-full">
              <HeartHandshake className="h-5 w-5" />
              I&apos;m a Wedding Planner
            </Button>
          </Link>
        </Card>

        {/* 1-Click Demo Mode */}
        <Card className="space-y-3 border-gold/50 bg-gold-light/40 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-maroon">
              1-Click Demo Mode
            </p>
            <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-maroon">
              PIN: {DEMO_CREDENTIALS.eventPin}
            </span>
          </div>
          <p className="text-xs text-stone-600">
            Pre-loaded with <span className="font-semibold">Rohan &amp; Ananya</span>{" "}
            and 8 Indian wedding guests so you can test both sides immediately.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="gold"
              size="md"
              onClick={handleDemoGuest}
              disabled={isPending}
            >
              <UserCheck className="h-4 w-4" />
              Demo Guest
            </Button>
            <Link href="/admin" className="block">
              <Button type="button" variant="secondary" size="md" className="w-full">
                Demo Planner
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      <footer className="mt-8 text-center text-[11px] text-stone-500">
        {APP_CONFIG.appName} &middot; Event-only connections for Indian weddings.
      </footer>
    </main>
  );
}
