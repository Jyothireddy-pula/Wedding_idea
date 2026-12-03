"use client";

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
} from "framer-motion";
import {
  Briefcase,
  CheckCircle2,
  Heart,
  MapPin,
  MessageSquareHeart,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { submitSwipeAction } from "@/app/actions/wedding";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { useWeddingStore } from "@/lib/state/useWeddingStore";
import type { DiscoveryCandidate } from "@/lib/types/domain";

const QUICK_COMPLIMENTS = [
  "Love the sherwani / lehenga!",
  "See you near the paneer tikka counter?",
  "Your Sangeet energy is unmatched!",
];

function SwipeCard({
  candidate,
  isTop,
  onSwipe,
}: {
  candidate: DiscoveryCandidate;
  isTop: boolean;
  onSwipe: (dir: "LIKE" | "PASS", compliment?: string) => void;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-14, 14]);
  const likeOpacity = useTransform(x, [30, 120], [0, 1]);
  const passOpacity = useTransform(x, [-120, -30], [1, 0]);

  return (
    <motion.div
      style={isTop ? { x, rotate } : undefined}
      drag={isTop ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={(_, info) => {
        if (!isTop) return;
        if (info.offset.x > 105) onSwipe("LIKE");
        else if (info.offset.x < -105) onSwipe("PASS");
      }}
      initial={{ scale: 0.96, opacity: 0 }}
      animate={{ scale: isTop ? 1 : 0.96, opacity: 1, y: isTop ? 0 : 10 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
      className={`absolute inset-0 ${isTop ? "z-20 cursor-grab active:cursor-grabbing" : "z-10 pointer-events-none"}`}
    >
      <Card className="flex h-full flex-col overflow-hidden border-gold/40">
        {/* Top Portrait */}
        <div className="relative h-64 w-full shrink-0 overflow-hidden bg-maroon-dark">
          <img
            src={candidate.avatar_url}
            alt={candidate.full_name}
            className="h-full w-full object-cover"
            draggable={false}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-charcoal/85 via-charcoal/20 to-transparent" />

          {/* Swipe Overlays */}
          {isTop && (
            <>
              <motion.div
                style={{ opacity: likeOpacity }}
                className="absolute left-5 top-5 -rotate-12 rounded-xl border-2 border-emerald-400 bg-emerald-950/80 px-3 py-1 text-sm font-bold tracking-wider text-emerald-300"
              >
                SPARK ♥
              </motion.div>
              <motion.div
                style={{ opacity: passOpacity }}
                className="absolute right-5 top-5 rotate-12 rounded-xl border-2 border-rose-400 bg-rose-950/80 px-3 py-1 text-sm font-bold tracking-wider text-rose-200"
              >
                PASS
              </motion.div>
            </>
          )}

          {/* Side Badge */}
          <div className="absolute left-3.5 top-3.5 flex flex-wrap gap-1.5">
            <Badge
              variant="gold"
              className="bg-ivory/95 text-maroon-dark shadow-sm"
            >
              {candidate.side === "BRIDE"
                ? "Team Bride · Ladkiwale"
                : "Team Groom · Ladkewale"}
            </Badge>
            {candidate.is_verified && (
              <Badge variant="success" className="bg-emerald-950/85 text-emerald-200 border-emerald-400/40">
                <CheckCircle2 className="h-3 w-3" /> Selfie Verified
              </Badge>
            )}
          </div>

          <div className="absolute bottom-3.5 left-4 right-4 text-ivory">
            <h3 className="font-serif text-2xl font-bold leading-tight">
              {candidate.full_name}, {candidate.age}
            </h3>
            <p className="mt-0.5 text-xs font-medium text-gold-light">
              {candidate.relation_tag}
            </p>
          </div>
        </div>

        {/* Details & Icebreaker */}
        <div className="flex flex-1 flex-col justify-between p-4">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3 text-xs text-stone-600">
              <span className="inline-flex items-center gap-1">
                <Briefcase className="h-3.5 w-3.5 text-maroon" />
                {candidate.profession}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-maroon" />
                {candidate.city}
              </span>
            </div>

            {candidate.compliment_received && (
              <div className="rounded-2xl border border-gold/60 bg-gold-light/70 px-3 py-2 text-xs text-maroon-dark">
                <span className="font-semibold">Compliment sent to you:</span>{" "}
                &ldquo;{candidate.compliment_received}&rdquo;
              </div>
            )}

            <div className="rounded-2xl border border-stone-200/80 bg-ivory p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-maroon">
                {candidate.icebreaker_prompt}
              </p>
              <p className="mt-1 font-serif text-sm font-medium text-charcoal">
                &ldquo;{candidate.icebreaker_answer}&rdquo;
              </p>
            </div>
          </div>

          <p className="text-center text-[11px] text-stone-400">
            Drag right to Spark, left to Pass, or send a Wedding Compliment
          </p>
        </div>
      </Card>
    </motion.div>
  );
}

export function SwipeDeck({
  eventId,
  initialCandidates,
  onMutated,
}: {
  eventId: string;
  initialCandidates: DiscoveryCandidate[];
  onMutated: () => Promise<void>;
}) {
  const {
    sideFilter,
    minAge,
    maxAge,
    setSideFilter,
    setAgeRange,
    setCelebrationMatch,
  } = useWeddingStore();

  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [complimentOpen, setComplimentOpen] = useState(false);
  const [complimentText, setComplimentText] = useState(QUICK_COMPLIMENTS[0]!);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredCandidates = useMemo(
    () =>
      initialCandidates.filter((c) => {
        if (dismissedIds.includes(c.user_id)) return false;
        if (sideFilter !== "ALL" && c.side !== sideFilter) return false;
        if (c.age < minAge || c.age > maxAge) return false;
        return true;
      }),
    [initialCandidates, dismissedIds, sideFilter, minAge, maxAge]
  );

  const currentCard = filteredCandidates[0];
  const nextCard = filteredCandidates[1];

  const handleSwipe = (direction: "LIKE" | "PASS", compliment?: string) => {
    if (!currentCard || isPending) return;
    setFeedbackError(null);
    const targetId = currentCard.user_id;
    setDismissedIds((prev) => [...prev, targetId]);
    setComplimentOpen(false);

    startTransition(async () => {
      const res = await submitSwipeAction({
        eventId,
        swipedUserId: targetId,
        direction,
        complimentText: compliment,
      });

      if (!res.ok) {
        setFeedbackError(res.error);
        setDismissedIds((prev) => prev.filter((id) => id !== targetId));
        return;
      }

      if (res.matched && res.match) {
        setCelebrationMatch(res.match);
      }
      await onMutated();
    });
  };

  return (
    <div className="space-y-3">
      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(["ALL", "BRIDE", "GROOM"] as const).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => setSideFilter(side)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                sideFilter === side
                  ? "bg-maroon text-ivory shadow-sm"
                  : "border border-stone-300 bg-white text-stone-700"
              }`}
            >
              {side === "ALL"
                ? "All Guests"
                : side === "BRIDE"
                ? "Ladkiwale"
                : "Ladkewale"}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border border-gold/50 bg-white px-3 py-1.5 text-xs font-semibold text-maroon"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Age {minAge}–{maxAge}
        </button>
      </div>

      {filtersOpen && (
        <Card className="space-y-2.5 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal">
            <span>Age Range</span>
            <span className="text-maroon">
              {minAge} to {maxAge} yrs
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-stone-500">Min Age</label>
              <Input
                type="number"
                min={18}
                max={maxAge}
                value={minAge}
                onChange={(e) =>
                  setAgeRange(Math.max(18, Number(e.target.value) || 18), maxAge)
                }
              />
            </div>
            <div>
              <label className="text-[11px] text-stone-500">Max Age</label>
              <Input
                type="number"
                min={minAge}
                max={65}
                value={maxAge}
                onChange={(e) =>
                  setAgeRange(minAge, Math.min(65, Number(e.target.value) || 45))
                }
              />
            </div>
          </div>
        </Card>
      )}

      {feedbackError && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
          {feedbackError}
        </p>
      )}

      {/* Card Stack */}
      {currentCard ? (
        <>
          <div className="relative h-[475px] w-full">
            <AnimatePresence>
              {nextCard && (
                <SwipeCard
                  key={nextCard.user_id}
                  candidate={nextCard}
                  isTop={false}
                  onSwipe={handleSwipe}
                />
              )}
              <SwipeCard
                key={currentCard.user_id}
                candidate={currentCard}
                isTop
                onSwipe={handleSwipe}
              />
            </AnimatePresence>
          </div>

          {/* Compliment Drawer */}
          {complimentOpen && (
            <Card className="space-y-2.5 border-gold bg-gold-light/50 p-3.5">
              <p className="text-xs font-semibold text-maroon-dark">
                Send a Wedding Compliment to {currentCard.full_name}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_COMPLIMENTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setComplimentText(c)}
                    className="rounded-full border border-gold/60 bg-white px-2.5 py-1 text-[11px] font-medium text-charcoal hover:bg-gold-light"
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={complimentText}
                  onChange={(e) => setComplimentText(e.target.value)}
                  maxLength={200}
                />
                <Button
                  type="button"
                  onClick={() => handleSwipe("LIKE", complimentText)}
                  disabled={isPending}
                >
                  Send
                </Button>
              </div>
            </Card>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-center gap-4 pt-1">
            <button
              type="button"
              onClick={() => handleSwipe("PASS")}
              disabled={isPending}
              aria-label="Pass"
              className="flex h-14 w-14 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-600 shadow-sm transition hover:scale-105 active:scale-95"
            >
              <X className="h-6 w-6" />
            </button>

            <button
              type="button"
              onClick={() => setComplimentOpen((v) => !v)}
              disabled={isPending}
              aria-label="Send Wedding Compliment"
              className="flex h-12 items-center gap-1.5 rounded-full border border-gold bg-gold-light px-4 text-xs font-semibold text-maroon-dark shadow-sm transition hover:scale-105 active:scale-95"
            >
              <MessageSquareHeart className="h-4 w-4 text-maroon" />
              Compliment
            </button>

            <button
              type="button"
              onClick={() => handleSwipe("LIKE")}
              disabled={isPending}
              aria-label="Like"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-maroon text-gold shadow-md transition hover:scale-105 active:scale-95"
            >
              <Heart className="h-6 w-6 fill-current" />
            </button>
          </div>
        </>
      ) : (
        <Card className="p-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gold-light text-maroon">
            <Sparkles className="h-6 w-6" />
          </div>
          <h3 className="font-serif text-lg font-semibold text-charcoal">
            You&apos;ve seen everyone matching your filters!
          </h3>
          <p className="mt-1 text-xs text-stone-600">
            Check back as more guests scan the venue QR code, or widen your
            Team/Age filter.
          </p>
          {dismissedIds.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => setSideFilter("ALL")}
            >
              Reset Filters
            </Button>
          )}
        </Card>
      )}
    </div>
  );
}
