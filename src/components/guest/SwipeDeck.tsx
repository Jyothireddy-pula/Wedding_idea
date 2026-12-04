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
  EyeOff,
  Flag,
  Heart,
  MapPin,
  MessageSquareHeart,
  Shirt,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import {
  reportOrBlockUserAction,
  submitSwipeAction,
} from "@/app/actions/wedding";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { useWeddingStore } from "@/lib/state/useWeddingStore";
import type { DiscoveryCandidate, SwipeDirection } from "@/lib/types/domain";

const QUICK_COMPLIMENTS = [
  "10/10 outfit—meet at the bar?",
  "Love the sherwani / lehenga!",
  "See you near the paneer tikka counter?",
];

function SwipeCard({
  candidate,
  isTop,
  onSwipe,
  onReportBlock,
}: {
  candidate: DiscoveryCandidate;
  isTop: boolean;
  onSwipe: (dir: SwipeDirection, compliment?: string) => void;
  onReportBlock: (targetUserId: string) => void;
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
        <div className="relative h-60 w-full shrink-0 overflow-hidden bg-maroon-dark">
          <img
            src={candidate.avatar_url}
            alt={candidate.full_name}
            className={`h-full w-full object-cover transition duration-300 ${
              candidate.is_incognito ? "scale-105 blur-lg brightness-90" : ""
            }`}
            draggable={false}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-charcoal/90 via-charcoal/25 to-transparent" />

          {candidate.is_incognito && (
            <div className="absolute inset-x-0 top-14 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/60 bg-charcoal/80 px-3 py-1 text-[11px] font-semibold text-gold backdrop-blur-sm">
                <EyeOff className="h-3.5 w-3.5" />
                Incognito Photo &middot; Unlocks on Match
              </span>
            </div>
          )}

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

          {/* Side & Verified Badges */}
          <div className="absolute left-3.5 top-3.5 flex flex-wrap gap-1.5 pr-10">
            <Badge
              variant="gold"
              className="bg-ivory/95 text-maroon-dark shadow-sm"
            >
              {candidate.side === "BRIDE"
                ? "Team Bride · Ladkiwale"
                : "Team Groom · Ladkewale"}
            </Badge>
            {candidate.is_verified && (
              <Badge
                variant="success"
                className="border-emerald-400/40 bg-emerald-950/85 text-emerald-200"
              >
                <CheckCircle2 className="h-3 w-3" /> Verified
              </Badge>
            )}
          </div>

          {isTop && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReportBlock(candidate.user_id);
              }}
              aria-label={`Report or block ${candidate.full_name}`}
              title="Block or report guest"
              className="absolute right-3 top-3 rounded-full bg-charcoal/60 p-1.5 text-ivory/90 hover:bg-charcoal"
            >
              <Flag className="h-3.5 w-3.5" />
            </button>
          )}

          <div className="absolute bottom-3 left-4 right-4 text-ivory">
            <h3 className="font-serif text-xl font-bold leading-tight">
              {candidate.full_name}, {candidate.age}
            </h3>
            <p className="mt-0.5 text-xs font-medium text-gold-light">
              {candidate.relation_tag}
            </p>
          </div>
        </div>

        {/* Details, Live Outfit & Icebreaker */}
        <div className="flex flex-1 flex-col justify-between p-3.5">
          <div className="space-y-2">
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

            {candidate.live_outfit_status && (
              <div className="flex items-start gap-1.5 rounded-xl bg-gold-light/65 px-2.5 py-1.5 text-[11px] font-medium text-maroon-dark">
                <Shirt className="mt-0.5 h-3.5 w-3.5 shrink-0 text-maroon" />
                <span>{candidate.live_outfit_status}</span>
              </div>
            )}

            {candidate.attending_functions.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {candidate.attending_functions.map((fnName) => (
                  <span
                    key={fnName}
                    className="rounded-full border border-stone-200 bg-ivory px-2 py-0.5 text-[10px] font-semibold text-stone-600"
                  >
                    {fnName}
                  </span>
                ))}
              </div>
            )}

            {candidate.compliment_received && (
              <div className="rounded-xl border border-gold/60 bg-gold-light/80 px-2.5 py-1.5 text-[11px] text-maroon-dark">
                <span className="font-semibold">Compliment:</span> &ldquo;
                {candidate.compliment_received}&rdquo;
              </div>
            )}

            <div className="rounded-2xl border border-stone-200/80 bg-ivory p-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-maroon">
                {candidate.icebreaker_prompt}
              </p>
              <p className="mt-0.5 font-serif text-xs font-medium text-charcoal">
                &ldquo;{candidate.icebreaker_answer}&rdquo;
              </p>
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

export function SwipeDeck({
  eventId,
  subEvents,
  initialCandidates,
  onMutated,
}: {
  eventId: string;
  subEvents: string[];
  initialCandidates: DiscoveryCandidate[];
  onMutated: () => Promise<void>;
}) {
  const {
    sideFilter,
    functionFilter,
    minAge,
    maxAge,
    offlineSwipes,
    setSideFilter,
    setFunctionFilter,
    setAgeRange,
    setCelebrationMatch,
    enqueueSwipe,
  } = useWeddingStore();

  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [complimentOpen, setComplimentOpen] = useState(false);
  const [complimentText, setComplimentText] = useState(QUICK_COMPLIMENTS[0]!);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const queuedIds = useMemo(
    () => new Set(offlineSwipes.map((s) => s.swipedUserId)),
    [offlineSwipes]
  );

  const filteredCandidates = useMemo(
    () =>
      initialCandidates.filter((c) => {
        if (dismissedIds.includes(c.user_id) || queuedIds.has(c.user_id)) {
          return false;
        }
        if (sideFilter !== "ALL" && c.side !== sideFilter) return false;
        if (
          functionFilter !== "ALL" &&
          !c.attending_functions.includes(functionFilter)
        ) {
          return false;
        }
        if (c.age < minAge || c.age > maxAge) return false;
        return true;
      }),
    [
      initialCandidates,
      dismissedIds,
      queuedIds,
      sideFilter,
      functionFilter,
      minAge,
      maxAge,
    ]
  );

  const currentCard = filteredCandidates[0];
  const nextCard = filteredCandidates[1];

  const handleSwipe = (direction: SwipeDirection, compliment?: string) => {
    if (!currentCard || isPending) return;
    setFeedbackError(null);
    setStatusNotice(null);
    const targetId = currentCard.user_id;
    setDismissedIds((prev) => [...prev, targetId]);
    setComplimentOpen(false);

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueSwipe({
        eventId,
        swipedUserId: targetId,
        direction,
        complimentText: compliment,
      });
      setStatusNotice("Banquet offline mode: swipe queued & will sync automatically.");
      return;
    }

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

  const handleReportBlock = (targetUserId: string) => {
    setDismissedIds((prev) => [...prev, targetUserId]);
    startTransition(async () => {
      const res = await reportOrBlockUserAction({
        eventId,
        targetUserId,
        actionType: "REPORT_AND_BLOCK",
        reason: "Blocked & reported from discovery card",
      });
      if (res.ok) {
        setStatusNotice("Guest blocked and reported privately.");
        await onMutated();
      }
    });
  };

  return (
    <div className="space-y-3">
      {/* Team & Age Filter Bar */}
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
                ? "All"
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

      {/* Sub-Event Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFunctionFilter("ALL")}
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
            functionFilter === "ALL"
              ? "bg-gold-light text-maroon-dark border border-gold"
              : "bg-white text-stone-600 border border-stone-200"
          }`}
        >
          All Functions
        </button>
        {subEvents.map((fnName) => (
          <button
            key={fnName}
            type="button"
            onClick={() => setFunctionFilter(fnName)}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              functionFilter === fnName
                ? "bg-gold-light text-maroon-dark border border-gold"
                : "bg-white text-stone-600 border border-stone-200"
            }`}
          >
            At {fnName}
          </button>
        ))}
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

      {statusNotice && (
        <p className="rounded-xl bg-gold-light px-3 py-2 text-xs font-medium text-maroon-dark">
          {statusNotice}
        </p>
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
                  onReportBlock={handleReportBlock}
                />
              )}
              <SwipeCard
                key={currentCard.user_id}
                candidate={currentCard}
                isTop
                onSwipe={handleSwipe}
                onReportBlock={handleReportBlock}
              />
            </AnimatePresence>
          </div>

          {/* Super-Compliment Drawer */}
          {complimentOpen && (
            <Card className="space-y-2.5 border-gold bg-gold-light/50 p-3.5">
              <p className="text-xs font-semibold text-maroon-dark">
                Send a Wedding Super-Compliment to {currentCard.full_name}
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
                  onClick={() => handleSwipe("COMPLIMENT", complimentText)}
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
              aria-label="Send Wedding Super-Compliment"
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
            Team / Function / Age filter.
          </p>
          {(sideFilter !== "ALL" || functionFilter !== "ALL") && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setSideFilter("ALL");
                setFunctionFilter("ALL");
              }}
            >
              Reset Filters
            </Button>
          )}
        </Card>
      )}
    </div>
  );
}
