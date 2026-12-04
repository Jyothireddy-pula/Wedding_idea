"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Clock,
  Flame,
  Hourglass,
  MessageCircleHeart,
  Sparkles,
  Ticket,
  UtensilsCrossed,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import {
  getGuestWorkspaceAction,
  sendMessageAction,
  submitSwipeAction,
  type GuestWorkspacePayload,
} from "@/app/actions/wedding";
import { DecoyWeddingSchedule } from "@/components/guest/DecoyWeddingSchedule";
import { MatchCelebrationModal } from "@/components/guest/MatchCelebrationModal";
import { MatchesAndChat } from "@/components/guest/MatchesAndChat";
import { MyPassTab } from "@/components/guest/MyPassTab";
import { SwipeDeck } from "@/components/guest/SwipeDeck";
import { DemoSwitcher } from "@/components/shared/DemoSwitcher";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { useWeddingStore } from "@/lib/state/useWeddingStore";

function formatDaysRemaining(expiresAtIso: string): number {
  const diffMs = new Date(expiresAtIso).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export function GuestWorkspace({
  initialData,
}: {
  initialData: GuestWorkspacePayload;
}) {
  const queryClient = useQueryClient();
  const {
    activeTab,
    decoyMode,
    offlineSwipes,
    offlineMessages,
    setActiveTab,
    setDecoyMode,
    removeQueuedSwipe,
    removeQueuedMessage,
  } = useWeddingStore();

  const workspaceQuery = useQuery({
    queryKey: ["guest-workspace"],
    queryFn: () => getGuestWorkspaceAction(),
    initialData,
    refetchInterval: 6000,
  });

  const data = workspaceQuery.data;

  const refreshWorkspace = async () => {
    await queryClient.invalidateQueries({ queryKey: ["guest-workspace"] });
  };

  // Auto-flush Zustand offline swipes & messages when banquet hall signal returns
  useEffect(() => {
    const flushQueue = async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (offlineSwipes.length === 0 && offlineMessages.length === 0) return;

      for (const s of offlineSwipes) {
        const res = await submitSwipeAction({
          eventId: s.eventId,
          swipedUserId: s.swipedUserId,
          direction: s.direction,
          complimentText: s.complimentText,
        });
        if (res.ok) removeQueuedSwipe(s.id);
      }

      for (const m of offlineMessages) {
        const res = await sendMessageAction({
          matchId: m.matchId,
          content: m.content,
        });
        if (res.ok) removeQueuedMessage(m.id);
      }

      await queryClient.invalidateQueries({ queryKey: ["guest-workspace"] });
    };

    void flushQueue();
    window.addEventListener("online", flushQueue);
    return () => window.removeEventListener("online", flushQueue);
  }, [
    offlineSwipes,
    offlineMessages,
    removeQueuedSwipe,
    removeQueuedMessage,
    queryClient,
  ]);

  if (!data.authenticated || !data.event || !data.user || !data.participant) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-5 text-center">
        <Card className="space-y-4 p-6">
          <Sparkles className="mx-auto h-10 w-10 text-maroon" />
          <h1 className="font-serif text-xl font-bold text-charcoal">
            Check In to Your Wedding
          </h1>
          <p className="text-xs text-stone-600">
            Scan your wedding&apos;s QR code or enter the demo celebration from
            the home screen.
          </p>
          <Link href="/" className="block">
            <Button className="w-full">Go to Wedding Check-In</Button>
          </Link>
        </Card>
      </main>
    );
  }

  if (decoyMode) {
    return (
      <DecoyWeddingSchedule
        event={data.event}
        onExitDecoy={() => setDecoyMode(false)}
      />
    );
  }

  const daysLeft = formatDaysRemaining(data.event.expires_at);

  if (data.participant.status === "PENDING") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
        <Card className="space-y-4 p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gold-light text-maroon">
            <Hourglass className="h-6 w-6" />
          </div>
          <Badge variant="gold" className="mx-auto">
            Awaiting Host Approval
          </Badge>
          <h1 className="font-serif text-xl font-bold text-charcoal">
            You&apos;re in the Welcome Queue
          </h1>
          <p className="text-xs leading-relaxed text-stone-600">
            The hosts of{" "}
            <span className="font-semibold">{data.event.couple_names}</span>{" "}
            have enabled Host Approval Mode to keep the guest list private.
            Your pass unlocks automatically once approved!
          </p>
          <div className="flex justify-center">
            <DemoSwitcher currentRole="guest" />
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={refreshWorkspace}
            className="w-full"
          >
            Refresh Status
          </Button>
        </Card>
      </main>
    );
  }

  const queuedTotal = offlineSwipes.length + offlineMessages.length;

  return (
    <div className="mx-auto min-h-screen max-w-md pb-24">
      {/* Top Wedding Header + Demo Switcher + Auntie Decoy Button */}
      <header className="sticky top-0 z-30 border-b border-gold/30 bg-ivory/95 px-4 pb-3 pt-3 backdrop-blur-md">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold uppercase tracking-widest text-maroon">
              {data.event.city} &middot; {data.event.venue_name}
            </p>
            <h1 className="truncate font-serif text-base font-bold text-charcoal">
              {data.event.couple_names}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDecoyMode(true)}
              title="Auntie / Boss Mode — Switch to Wedding Schedule & Food Menu"
              className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
            >
              <UtensilsCrossed className="h-3 w-3 text-maroon" />
              Menu
            </button>
            <DemoSwitcher currentRole="guest" />
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-gold-light/80 px-3 py-1.5 text-[11px] font-medium text-maroon-dark">
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 shrink-0 text-maroon" />
            Event room closes in {daysLeft} {daysLeft === 1 ? "day" : "days"}{" "}
            — exchange socials before the Vidaai!
          </span>
          {queuedTotal > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-maroon px-2 py-0.5 text-[10px] text-gold">
              <WifiOff className="h-3 w-3" /> {queuedTotal} queued
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="px-4 pt-4">
        {activeTab === "discover" && (
          <SwipeDeck
            eventId={data.event.id}
            subEvents={data.event.sub_events}
            initialCandidates={data.candidates}
            onMutated={refreshWorkspace}
          />
        )}

        {activeTab === "matches" && (
          <MatchesAndChat
            eventId={data.event.id}
            currentUserId={data.user.id}
            matches={data.matches}
            onMutated={refreshWorkspace}
          />
        )}

        {activeTab === "pass" && (
          <MyPassTab
            event={data.event}
            user={data.user}
            participant={data.participant}
            onMutated={refreshWorkspace}
          />
        )}
      </main>

      <MatchCelebrationModal />

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Guest Navigation"
        className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 border-t border-gold/40 bg-white/95 px-4 py-2 backdrop-blur-md"
      >
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("discover")}
            className={`flex min-h-12 flex-col items-center justify-center rounded-2xl text-xs font-semibold transition ${
              activeTab === "discover"
                ? "bg-maroon text-gold"
                : "text-stone-600 hover:bg-ivory"
            }`}
          >
            <Flame className="h-5 w-5" />
            <span className="mt-0.5 text-[11px]">Discover</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("matches")}
            className={`relative flex min-h-12 flex-col items-center justify-center rounded-2xl text-xs font-semibold transition ${
              activeTab === "matches"
                ? "bg-maroon text-gold"
                : "text-stone-600 hover:bg-ivory"
            }`}
          >
            <MessageCircleHeart className="h-5 w-5" />
            <span className="mt-0.5 text-[11px]">
              Matches ({data.matches.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("pass")}
            className={`flex min-h-12 flex-col items-center justify-center rounded-2xl text-xs font-semibold transition ${
              activeTab === "pass"
                ? "bg-maroon text-gold"
                : "text-stone-600 hover:bg-ivory"
            }`}
          >
            <Ticket className="h-5 w-5" />
            <span className="mt-0.5 text-[11px]">My Pass</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
