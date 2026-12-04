"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
} from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  Flame,
  Heart,
  ImagePlus,
  Instagram,
  LogOut,
  MessageCircle,
  MessageCircleHeart,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  getGuestAppState,
  getMatchMessagesAction,
  joinEvent,
  logoutGuestAction,
  sendMessage,
  swipeGuest,
  uploadGuestPhotos,
  type GuestAppState,
} from "@/app/actions/wedding";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { createSupabaseBrowserClient } from "@/lib/db/supabase";
import { useWeddingStore } from "@/lib/state/useWeddingStore";
import type { WeddingGuest, WeddingSide } from "@/lib/types/domain";

const RELATION_OPTIONS = [
  "Bride's College Friend",
  "Bride's Childhood Bestie",
  "Bride's Cousin",
  "Groom's College Roommate",
  "Groom's Cousin",
  "Family Friend",
];

const PROMPT_SUGGESTIONS = [
  "Paneer Tikka Counter",
  "Dance Floor",
  "Open Bar",
  "Chai & Jalebi Counter",
];

const CONFETTI_PIECES = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  x: ((i % 8) - 3.5) * 34,
  delay: (i % 4) * 0.06,
  color: i % 2 === 0 ? "#D4AF37" : "#7A1C24",
  rotate: (i % 2 === 0 ? 1 : -1) * (110 + i * 24),
}));

function daysUntil(isoDate: string): number {
  return Math.max(
    0,
    Math.ceil((new Date(isoDate).getTime() - Date.now()) / 86_400_000)
  );
}

// ============================================================================
// SCREEN 2: 30-SECOND PROFILE SETUP (1 TO 3 MULTI-PHOTO UPLOADER)
// ============================================================================
function ProfileSetupScreen({
  eventPin,
  coupleNames,
  verifiedPhone,
  onCompleted,
}: {
  eventPin: string;
  coupleNames: string;
  verifiedPhone: string;
  onCompleted: () => Promise<void>;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photos, setPhotos] = useState<Array<{ file: File; previewUrl: string }>>(
    []
  );
  const [draggingOver, setDraggingOver] = useState(false);
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("27");
  const [profession, setProfession] = useState("");
  const [side, setSide] = useState<WeddingSide>("BRIDE");
  const [relationTag, setRelationTag] = useState(RELATION_OPTIONS[0]!);
  const [promptAnswer, setPromptAnswer] = useState(PROMPT_SUGGESTIONS[0]!);
  const [instagramHandle, setInstagramHandle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    setError(null);
    const remaining = 3 - photos.length;
    if (remaining <= 0) {
      setError("Maximum 3 photos allowed.");
      return;
    }

    const validFiles = Array.from(incoming)
      .filter((f) => ["image/jpeg", "image/png", "image/webp"].includes(f.type))
      .slice(0, remaining);

    if (validFiles.length === 0) {
      setError("Please select JPEG, PNG, or WebP images (max 5MB each).");
      return;
    }

    for (const file of validFiles) {
      if (file.size > 5 * 1024 * 1024) {
        setError(`${file.name} exceeds 5MB limit.`);
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      setPhotos((prev) => [...prev.slice(0, 2), { file, previewUrl }]);
    }
  };

  const movePhoto = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= photos.length) return;
    setPhotos((prev) => {
      const copy = [...prev];
      const item = copy[idx]!;
      copy[idx] = copy[nextIdx]!;
      copy[nextIdx] = item;
      return copy;
    });
  };

  const removePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (photos.length < 1 || photos.length > 3) {
      setError("Upload between 1 and 3 photos before continuing.");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      for (const p of photos) {
        formData.append("photos", p.file);
      }

      const uploadRes = await uploadGuestPhotos(formData);
      if (!uploadRes.ok) {
        setError(uploadRes.error);
        return;
      }

      const joinRes = await joinEvent({
        eventPin,
        fullName,
        age: Number(age),
        profession,
        side,
        relationTag,
        promptAnswer,
        instagramHandle,
        photoUrls: uploadRes.photoUrls,
      });

      if (!joinRes.ok) {
        setError(joinRes.error);
        return;
      }
      await onCompleted();
    });
  };

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3" /> {verifiedPhone} Verified
        </Badge>
        <Badge variant="gold">30s Profile Setup</Badge>
      </div>

      {error && (
        <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      <Card className="space-y-4 p-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-maroon">
            {coupleNames}
          </p>
          <h1 className="font-serif text-xl font-bold text-charcoal">
            Create Your Wedding Card
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Multi-Photo Uploader (1 to 3 photos) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-700">
                Your Photos (1 required, up to 3)
              </label>
              <span className="text-[11px] font-semibold text-maroon">
                {photos.length} / 3 uploaded
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingOver(true);
              }}
              onDragLeave={() => setDraggingOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDraggingOver(false);
                addFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-4 text-center transition ${
                draggingOver
                  ? "border-maroon bg-maroon/5"
                  : "border-gold/60 bg-ivory hover:border-maroon/60"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => addFiles(e.target.files)}
                className="hidden"
              />
              <ImagePlus className="mx-auto mb-1.5 h-6 w-6 text-maroon" />
              <p className="text-xs font-semibold text-charcoal">
                Tap to pick from gallery / camera or drag &amp; drop
              </p>
              <p className="text-[10px] text-stone-500">
                JPEG, PNG, WebP &middot; max 5MB per photo
              </p>
            </div>

            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                {photos.map((p, idx) => (
                  <div
                    key={p.previewUrl}
                    className="relative overflow-hidden rounded-2xl border border-gold/60 bg-white"
                  >
                    <img
                      src={p.previewUrl}
                      alt={`Upload ${idx + 1}`}
                      className="h-28 w-full object-cover"
                    />
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-maroon px-1.5 py-0.5 text-[10px] font-bold text-gold">
                      {idx === 0 ? "Main" : idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      aria-label="Remove photo"
                      className="absolute right-1 top-1 rounded-full bg-charcoal/75 p-1 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                    <div className="flex justify-between bg-ivory px-1.5 py-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePhoto(idx, -1)}
                        className="rounded p-0.5 text-stone-600 disabled:opacity-30"
                        aria-label="Move photo left"
                      >
                        <ArrowLeft className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === photos.length - 1}
                        onClick={() => movePhoto(idx, 1)}
                        className="rounded p-0.5 text-stone-600 disabled:opacity-30"
                        aria-label="Move photo right"
                      >
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Side Selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSide("BRIDE")}
              className={`rounded-2xl border p-3 text-left transition ${
                side === "BRIDE"
                  ? "border-maroon bg-maroon/10 text-maroon-dark"
                  : "border-stone-200 bg-white"
              }`}
            >
              <p className="text-xs font-bold">Team Bride</p>
              <p className="text-[11px] text-stone-600">Ladkiwale</p>
            </button>
            <button
              type="button"
              onClick={() => setSide("GROOM")}
              className={`rounded-2xl border p-3 text-left transition ${
                side === "GROOM"
                  ? "border-maroon bg-maroon/10 text-maroon-dark"
                  : "border-stone-200 bg-white"
              }`}
            >
              <p className="text-xs font-bold">Team Groom</p>
              <p className="text-[11px] text-stone-600">Ladkewale</p>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Name
              </label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aditi Sharma"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Age (18+)
              </label>
              <Input
                type="number"
                min={18}
                max={99}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">
              Profession
            </label>
            <Input
              value={profession}
              onChange={(e) => setProfession(e.target.value)}
              placeholder="Product Designer, Mumbai"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">
              Connection to Couple
            </label>
            <select
              value={relationTag}
              onChange={(e) => setRelationTag(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
            >
              {RELATION_OPTIONS.map((rel) => (
                <option key={rel} value={rel}>
                  {rel}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">
              Find me near the...
            </label>
            <div className="mb-1.5 flex flex-wrap gap-1.5">
              {PROMPT_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setPromptAnswer(s)}
                  className="rounded-full border border-gold/50 bg-gold-light/60 px-2.5 py-0.5 text-[11px] font-medium text-maroon-dark"
                >
                  {s}
                </button>
              ))}
            </div>
            <Input
              value={promptAnswer}
              onChange={(e) => setPromptAnswer(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">
              Instagram Handle (hidden until mutual match)
            </label>
            <Input
              value={instagramHandle}
              onChange={(e) => setInstagramHandle(e.target.value)}
              placeholder="@yourhandle"
            />
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={isPending || photos.length < 1}
          >
            {isPending
              ? "Uploading & Creating Profile..."
              : photos.length < 1
              ? "Upload at least 1 photo to continue"
              : "Start Discovering Guests"}
          </Button>
        </form>
      </Card>
    </main>
  );
}

// ============================================================================
// SCREEN 3: DISCOVER SWIPE CARD WITH STORY-STYLE TAP PHOTO CAROUSEL
// ============================================================================
function SwipeCard({
  guest,
  isTop,
  onSwipe,
}: {
  guest: WeddingGuest;
  isTop: boolean;
  onSwipe: (liked: boolean) => void;
}) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const pointerStartX = useRef<number | null>(null);
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-14, 14]);
  const likeOpacity = useTransform(x, [30, 120], [0, 1]);
  const passOpacity = useTransform(x, [-120, -30], [1, 0]);

  const photos = guest.photo_urls;
  const activePhoto = photos[photoIndex] ?? photos[0] ?? "";

  const handlePhotoTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (photos.length <= 1) return;
    if (
      pointerStartX.current !== null &&
      Math.abs(e.clientX - pointerStartX.current) > 10
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const isLeftHalf = e.clientX - rect.left < rect.width / 2;
    setPhotoIndex((prev) =>
      isLeftHalf
        ? prev === 0
          ? photos.length - 1
          : prev - 1
        : (prev + 1) % photos.length
    );
  };

  return (
    <motion.div
      style={isTop ? { x, rotate } : undefined}
      drag={isTop ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={(_, info) => {
        if (!isTop) return;
        if (info.offset.x > 100) onSwipe(true);
        else if (info.offset.x < -100) onSwipe(false);
      }}
      initial={{ scale: 0.96, opacity: 0 }}
      animate={{ scale: isTop ? 1 : 0.96, opacity: 1, y: isTop ? 0 : 10 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
      className={`absolute inset-0 ${isTop ? "z-20 cursor-grab active:cursor-grabbing" : "z-10 pointer-events-none"}`}
    >
      <Card className="flex h-full flex-col overflow-hidden border-gold/40">
        <div
          onPointerDown={(e) => {
            pointerStartX.current = e.clientX;
          }}
          onClick={handlePhotoTap}
          className="relative h-64 w-full shrink-0 overflow-hidden bg-maroon-dark"
        >
          <img
            src={activePhoto}
            alt={`${guest.full_name} photo ${photoIndex + 1}`}
            className="h-full w-full object-cover"
            draggable={false}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-charcoal/85 via-charcoal/20 to-transparent" />

          {photos.length > 1 && (
            <div className="pointer-events-none absolute inset-x-3 top-2.5 z-10 flex gap-1">
              {photos.map((_, idx) => (
                <div
                  key={idx}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/35"
                >
                  <div
                    className={`h-full rounded-full transition-all ${
                      idx === photoIndex
                        ? "w-full bg-gold"
                        : idx < photoIndex
                        ? "w-full bg-white/85"
                        : "w-0"
                    }`}
                  />
                </div>
              ))}
            </div>
          )}

          {isTop && (
            <>
              <motion.div
                style={{ opacity: likeOpacity }}
                className="pointer-events-none absolute left-5 top-8 -rotate-12 rounded-xl border-2 border-emerald-400 bg-emerald-950/80 px-3 py-1 text-sm font-bold text-emerald-300"
              >
                LIKE ♥
              </motion.div>
              <motion.div
                style={{ opacity: passOpacity }}
                className="pointer-events-none absolute right-5 top-8 rotate-12 rounded-xl border-2 border-rose-400 bg-rose-950/80 px-3 py-1 text-sm font-bold text-rose-200"
              >
                PASS
              </motion.div>
            </>
          )}

          <div className="pointer-events-none absolute left-3.5 top-6 flex gap-1.5">
            <Badge variant="gold" className="bg-ivory/95 text-maroon-dark">
              {guest.side === "BRIDE"
                ? "Team Bride · Ladkiwale"
                : "Team Groom · Ladkewale"}
            </Badge>
          </div>

          <div className="pointer-events-none absolute bottom-3.5 left-4 right-4 text-ivory">
            <h2 className="font-serif text-2xl font-bold">
              {guest.full_name}, {guest.age}
            </h2>
            <p className="text-xs font-medium text-gold-light">
              {guest.relation_tag}
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between p-4">
          <div className="space-y-3">
            <p className="inline-flex items-center gap-1.5 text-xs text-stone-600">
              <Briefcase className="h-3.5 w-3.5 text-maroon" />
              {guest.profession}
            </p>

            <div className="rounded-2xl border border-gold/40 bg-ivory p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-maroon">
                Find me near the...
              </p>
              <p className="mt-1 font-serif text-sm font-medium text-charcoal">
                &ldquo;{guest.prompt_answer}&rdquo;
              </p>
            </div>
          </div>
          <p className="text-center text-[11px] text-stone-400">
            {photos.length > 1
              ? `Tap photo sides to view ${photos.length} photos · `
              : ""}
            Instagram unlocks on mutual match
          </p>
        </div>
      </Card>
    </motion.div>
  );
}

// ============================================================================
// MAIN GUEST APP (/app)
// ============================================================================
export function GuestApp({ initialData }: { initialData: GuestAppState }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    activeTab,
    sideFilter,
    activeChatMatchId,
    celebrationMatch,
    setActiveTab,
    setSideFilter,
    setActiveChatMatchId,
    setCelebrationMatch,
  } = useWeddingStore();

  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [isPending, startTransition] = useTransition();

  const stateQuery = useQuery({
    queryKey: ["guest-app-state"],
    queryFn: () => getGuestAppState(),
    initialData,
    refetchInterval: 5000,
  });

  const data = stateQuery.data;

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ["guest-app-state"] });
  };

  const selectedMatch =
    data.matches.find((m) => m.match_id === activeChatMatchId) ?? null;

  const messagesQuery = useQuery({
    queryKey: ["match-messages", selectedMatch?.match_id],
    queryFn: async () => {
      if (!selectedMatch) return [];
      const res = await getMatchMessagesAction(selectedMatch.match_id);
      if (!res.ok) throw new Error(res.error ?? "Failed to load messages");
      return res.messages;
    },
    enabled: Boolean(selectedMatch),
    refetchInterval: 2500,
  });

  useEffect(() => {
    if (!selectedMatch) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`match-chat-${selectedMatch.match_id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `match_id=eq.${selectedMatch.match_id}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ["match-messages", selectedMatch.match_id],
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [selectedMatch, queryClient]);

  const filteredCandidates = useMemo(
    () =>
      data.candidates.filter((c) => {
        if (dismissedIds.includes(c.id)) return false;
        if (sideFilter !== "ALL" && c.side !== sideFilter) return false;
        return true;
      }),
    [data.candidates, dismissedIds, sideFilter]
  );

  if (data.phase === "profile_setup") {
    return (
      <ProfileSetupScreen
        eventPin={data.verifiedPin ?? ""}
        coupleNames={data.event?.couple_names ?? "Your Wedding"}
        verifiedPhone={data.verifiedPhone ?? ""}
        onCompleted={refreshAll}
      />
    );
  }

  if (data.phase !== "active" || !data.event || !data.currentGuest) {
    return null;
  }

  const currentCard = filteredCandidates[0];
  const nextCard = filteredCandidates[1];
  const daysLeft = daysUntil(data.event.expires_at);

  const handleSwipe = (liked: boolean) => {
    if (!currentCard || isPending || !data.event) return;
    const targetId = currentCard.id;
    setDismissedIds((prev) => [...prev, targetId]);

    startTransition(async () => {
      const res = await swipeGuest({
        eventId: data.event!.id,
        swipedId: targetId,
        liked,
      });
      if (!res.ok) {
        setDismissedIds((prev) => prev.filter((id) => id !== targetId));
        return;
      }
      if (res.matched && res.match) {
        setCelebrationMatch(res.match);
      }
      await refreshAll();
    });
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMatch || !draft.trim()) return;
    const content = draft.trim();
    setDraft("");
    startTransition(async () => {
      const res = await sendMessage({
        matchId: selectedMatch.match_id,
        content,
      });
      if (res.ok) {
        await queryClient.invalidateQueries({
          queryKey: ["match-messages", selectedMatch.match_id],
        });
        await refreshAll();
      }
    });
  };

  const handleLogout = () => {
    startTransition(async () => {
      await logoutGuestAction();
      router.push("/");
      router.refresh();
    });
  };

  return (
    <div className="mx-auto min-h-screen max-w-md pb-24">
      <header className="sticky top-0 z-30 border-b border-gold/30 bg-ivory/95 px-4 pb-3 pt-3 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-maroon">
              {data.event.venue}
            </p>
            <h1 className="font-serif text-base font-bold text-charcoal">
              {data.event.couple_names}
            </h1>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-600"
          >
            <LogOut className="h-3 w-3" />
            {data.currentGuest.full_name.split(" ")[0]}
          </button>
        </div>

        <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-gold-light/80 px-3 py-1.5 text-[11px] font-medium text-maroon-dark">
          <Clock className="h-3.5 w-3.5 shrink-0 text-maroon" />
          <span>
            Wedding room closes in {daysLeft} {daysLeft === 1 ? "day" : "days"}
          </span>
        </div>
      </header>

      <main className="px-4 pt-4">
        {activeTab === "discover" && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-gold/30 bg-white p-1">
              {(["ALL", "BRIDE", "GROOM"] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setSideFilter(side)}
                  className={`rounded-xl py-2 text-xs font-semibold transition ${
                    sideFilter === side
                      ? "bg-maroon text-gold shadow-sm"
                      : "text-stone-600 hover:text-maroon"
                  }`}
                >
                  {side === "ALL"
                    ? "All"
                    : side === "BRIDE"
                    ? "Team Bride"
                    : "Team Groom"}
                </button>
              ))}
            </div>

            {currentCard ? (
              <>
                <div className="relative h-[455px] w-full">
                  <AnimatePresence>
                    {nextCard && (
                      <SwipeCard
                        key={nextCard.id}
                        guest={nextCard}
                        isTop={false}
                        onSwipe={handleSwipe}
                      />
                    )}
                    <SwipeCard
                      key={currentCard.id}
                      guest={currentCard}
                      isTop
                      onSwipe={handleSwipe}
                    />
                  </AnimatePresence>
                </div>

                <div className="flex items-center justify-center gap-8 pt-2">
                  <button
                    type="button"
                    onClick={() => handleSwipe(false)}
                    disabled={isPending}
                    aria-label="Pass"
                    className="flex h-16 w-16 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-600 shadow-sm transition hover:scale-105 active:scale-95"
                  >
                    <X className="h-7 w-7" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwipe(true)}
                    disabled={isPending}
                    aria-label="Like"
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-maroon text-gold shadow-md transition hover:scale-105 active:scale-95"
                  >
                    <Heart className="h-7 w-7 fill-current" />
                  </button>
                </div>
              </>
            ) : (
              <Card className="p-8 text-center">
                <Sparkles className="mx-auto mb-3 h-10 w-10 text-maroon/70" />
                <h2 className="font-serif text-lg font-bold text-charcoal">
                  No more profiles right now
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  Switch your Team filter or check back as more guests join.
                </p>
                {sideFilter !== "ALL" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => setSideFilter("ALL")}
                  >
                    Show All Guests
                  </Button>
                )}
              </Card>
            )}
          </div>
        )}

        {activeTab === "matches" && !selectedMatch && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-charcoal">
                Matches
              </h2>
              <Badge variant="gold">{data.matches.length}</Badge>
            </div>

            {data.matches.length === 0 ? (
              <Card className="p-8 text-center">
                <MessageCircleHeart className="mx-auto mb-3 h-10 w-10 text-maroon/60" />
                <p className="font-serif text-base font-semibold text-charcoal">
                  No matches yet
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Like guests in Discover—mutual likes appear here!
                </p>
              </Card>
            ) : (
              <div className="space-y-2.5">
                {data.matches.map((m) => (
                  <button
                    key={m.match_id}
                    type="button"
                    onClick={() => setActiveChatMatchId(m.match_id)}
                    className="w-full text-left"
                  >
                    <Card className="flex items-center gap-3 p-3.5 transition hover:border-gold">
                      <img
                        src={m.partner.photo_urls[0] ?? ""}
                        alt={m.partner.full_name}
                        className="h-14 w-14 shrink-0 rounded-2xl border border-gold object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="truncate font-serif text-base font-bold text-charcoal">
                            {m.partner.full_name}
                          </h3>
                          <Badge variant="maroon">
                            {m.partner.side === "BRIDE"
                              ? "Team Bride"
                              : "Team Groom"}
                          </Badge>
                        </div>
                        {m.partner.instagram_handle && (
                          <p className="text-[11px] font-semibold text-maroon">
                            @{m.partner.instagram_handle}
                          </p>
                        )}
                        <p className="mt-0.5 truncate text-xs text-stone-500">
                          {m.last_message?.content ?? "Say hi!"}
                        </p>
                      </div>
                    </Card>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "matches" && selectedMatch && (
          <div className="flex h-[540px] flex-col">
            <Card className="mb-3 flex items-center justify-between p-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveChatMatchId(null)}
                  className="rounded-xl p-1.5 text-maroon hover:bg-maroon/10"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <img
                  src={selectedMatch.partner.photo_urls[0] ?? ""}
                  alt={selectedMatch.partner.full_name}
                  className="h-10 w-10 rounded-full border border-gold object-cover"
                />
                <div>
                  <h3 className="font-serif text-sm font-bold text-charcoal">
                    {selectedMatch.partner.full_name}
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    {selectedMatch.partner.relation_tag}
                  </p>
                </div>
              </div>
              {selectedMatch.partner.instagram_handle && (
                <Badge variant="gold">
                  <Instagram className="h-3 w-3" />@
                  {selectedMatch.partner.instagram_handle}
                </Badge>
              )}
            </Card>

            <Card className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
              {(messagesQuery.data ?? []).length === 0 ? (
                <p className="py-10 text-center text-xs text-stone-500">
                  Say hello and meet near{" "}
                  <span className="font-semibold">
                    {selectedMatch.partner.prompt_answer}
                  </span>
                  !
                </p>
              ) : (
                (messagesQuery.data ?? []).map((msg) => {
                  const mine = msg.sender_id === data.currentGuest!.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${mine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                          mine
                            ? "rounded-br-sm bg-maroon text-ivory"
                            : "rounded-bl-sm border border-stone-200 bg-ivory text-charcoal"
                        }`}
                      >
                        <p>{msg.content}</p>
                        <p
                          className={`mt-1 text-[10px] ${
                            mine ? "text-gold-light/80" : "text-stone-400"
                          }`}
                        >
                          {new Date(msg.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </Card>

            <form onSubmit={handleSendMessage} className="mt-3 flex gap-2">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message..."
                maxLength={1000}
              />
              <Button type="submit" disabled={isPending || !draft.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        )}
      </main>

      {/* Celebratory Match Popup */}
      <AnimatePresence>
        {celebrationMatch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/75 px-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.85, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 280, damping: 22 }}
              className="relative w-full max-w-sm overflow-hidden rounded-3xl border-2 border-gold bg-ivory p-6 text-center shadow-2xl"
            >
              <div className="pointer-events-none absolute inset-x-0 top-6 flex justify-center">
                {CONFETTI_PIECES.map((piece) => (
                  <motion.span
                    key={piece.id}
                    initial={{ y: 0, x: 0, opacity: 1, scale: 0.5, rotate: 0 }}
                    animate={{
                      y: [0, -60, 130],
                      x: [0, piece.x * 0.7, piece.x * 1.1],
                      opacity: [1, 1, 0],
                      rotate: piece.rotate,
                    }}
                    transition={{ duration: 1.4, delay: piece.delay }}
                    style={{ backgroundColor: piece.color }}
                    className="absolute h-2.5 w-2.5 rounded-sm"
                  />
                ))}
              </div>

              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-maroon text-gold">
                <Heart className="h-6 w-6 fill-current" />
              </div>

              <h2 className="font-serif text-2xl font-bold text-maroon-dark">
                It&apos;s a Wedding Match!
              </h2>
              <p className="mt-1 text-xs text-stone-600">
                You and{" "}
                <span className="font-semibold">
                  {celebrationMatch.partner.full_name}
                </span>{" "}
                liked each other.
              </p>

              <img
                src={celebrationMatch.partner.photo_urls[0] ?? ""}
                alt={celebrationMatch.partner.full_name}
                className="mx-auto my-4 h-28 w-24 rounded-2xl border-2 border-gold object-cover"
              />

              {celebrationMatch.partner.instagram_handle && (
                <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-gold bg-white px-3.5 py-1.5 text-xs font-bold text-maroon">
                  <Instagram className="h-3.5 w-3.5" />@
                  {celebrationMatch.partner.instagram_handle}
                </div>
              )}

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
                  Start Chatting
                </Button>
                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={() => setCelebrationMatch(null)}
                >
                  Keep Swiping
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimal 2-Tab Bottom Navigation */}
      <nav
        aria-label="Guest Navigation"
        className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 border-t border-gold/40 bg-white/95 px-4 py-2 backdrop-blur-md"
      >
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("discover")}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl text-xs font-semibold transition ${
              activeTab === "discover"
                ? "bg-maroon text-gold"
                : "text-stone-600 hover:bg-ivory"
            }`}
          >
            <Flame className="h-5 w-5" />
            <span>Discover</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("matches")}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl text-xs font-semibold transition ${
              activeTab === "matches"
                ? "bg-maroon text-gold"
                : "text-stone-600 hover:bg-ivory"
            }`}
          >
            <MessageCircleHeart className="h-5 w-5" />
            <span>Matches ({data.matches.length})</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
