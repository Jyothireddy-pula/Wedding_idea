"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Heart, MessageCircle, Shirt, Sparkles, X } from "lucide-react";
import { Badge, Button } from "@/components/ui/primitives";
import { useWeddingStore } from "@/lib/state/useWeddingStore";

const CONFETTI_PIECES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  x: ((i % 9) - 4) * 34,
  delay: (i % 5) * 0.06,
  color: i % 3 === 0 ? "#D4AF37" : i % 3 === 1 ? "#7A1C24" : "#E88D14",
  rotate: (i % 2 === 0 ? 1 : -1) * (120 + i * 25),
}));

export function MatchCelebrationModal() {
  const {
    celebrationMatch,
    setCelebrationMatch,
    setActiveTab,
    setActiveChatMatchId,
  } = useWeddingStore();

  return (
    <AnimatePresence>
      {celebrationMatch && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/75 px-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.85, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 280, damping: 22 }}
            className="relative w-full max-w-sm overflow-hidden rounded-3xl border-2 border-gold bg-ivory p-6 text-center shadow-2xl"
          >
            {/* Animated Confetti Burst */}
            <div className="pointer-events-none absolute inset-x-0 top-6 flex justify-center">
              {CONFETTI_PIECES.map((piece) => (
                <motion.span
                  key={piece.id}
                  initial={{ y: 0, x: 0, opacity: 1, scale: 0.4, rotate: 0 }}
                  animate={{
                    y: [0, -70, 140],
                    x: [0, piece.x * 0.7, piece.x * 1.15],
                    opacity: [1, 1, 0],
                    scale: [0.5, 1.1, 0.8],
                    rotate: piece.rotate,
                  }}
                  transition={{
                    duration: 1.5,
                    delay: piece.delay,
                    ease: "easeOut",
                  }}
                  style={{ backgroundColor: piece.color }}
                  className="absolute h-2.5 w-2.5 rounded-sm"
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => setCelebrationMatch(null)}
              aria-label="Close match modal"
              className="absolute right-4 top-4 rounded-full p-1.5 text-stone-500 hover:bg-stone-200/60"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-maroon text-gold shadow-md">
              <Heart className="h-7 w-7 fill-current" />
            </div>

            <Badge variant="gold" className="mb-2">
              <Sparkles className="h-3 w-3" /> Mutual Spark
            </Badge>

            <h2 className="font-serif text-2xl font-bold text-maroon-dark">
              It&apos;s a Wedding Match!
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              You and{" "}
              <span className="font-semibold">
                {celebrationMatch.partner.full_name}
              </span>{" "}
              both liked each other.
            </p>

            <div className="my-4 flex flex-col items-center space-y-2.5">
              <img
                src={celebrationMatch.partner.avatar_url}
                alt={celebrationMatch.partner.full_name}
                className="h-28 w-24 rounded-2xl border-2 border-gold object-cover shadow-md"
              />
              <div className="w-full rounded-2xl border border-gold/40 bg-white px-3.5 py-2 text-xs">
                <p className="font-semibold text-maroon">
                  {celebrationMatch.partner.side === "BRIDE"
                    ? "Team Bride (Ladkiwale)"
                    : "Team Groom (Ladkewale)"}
                </p>
                <p className="text-stone-600">
                  {celebrationMatch.partner.relation_tag} &middot;{" "}
                  {celebrationMatch.partner.city}
                </p>
              </div>
              {celebrationMatch.partner.live_outfit_status && (
                <div className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gold-light/70 px-3 py-2 text-[11px] font-medium text-maroon-dark">
                  <Shirt className="h-3.5 w-3.5 shrink-0 text-maroon" />
                  <span>{celebrationMatch.partner.live_outfit_status}</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  const id = celebrationMatch.match_id;
                  setCelebrationMatch(null);
                  setActiveChatMatchId(id);
                  setActiveTab("matches");
                }}
              >
                <MessageCircle className="h-4 w-4" />
                Say Hi in Match Chat
              </Button>
              <Button
                variant="ghost"
                size="md"
                className="w-full"
                onClick={() => setCelebrationMatch(null)}
              >
                Keep Discovering Guests
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
