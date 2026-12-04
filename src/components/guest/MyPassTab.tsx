"use client";

import {
  CheckCircle2,
  EyeOff,
  LogOut,
  Plus,
  ShieldAlert,
  Shirt,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  logoutSessionAction,
  updateLiveOutfitStatusAction,
  updatePrivacyShieldAction,
} from "@/app/actions/wedding";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import type {
  EventParticipant,
  GuestUser,
  WeddingEvent,
} from "@/lib/types/domain";

export function MyPassTab({
  event,
  user,
  participant,
  onMutated,
}: {
  event: WeddingEvent;
  user: GuestUser;
  participant: EventParticipant;
  onMutated: () => Promise<void>;
}) {
  const router = useRouter();
  const [liveOutfitStatus, setLiveOutfitStatus] = useState(
    participant.live_outfit_status
  );
  const [attendingFunctions, setAttendingFunctions] = useState<string[]>(
    participant.attending_functions
  );
  const [hideFromRelatives, setHideFromRelatives] = useState(
    participant.hide_from_relatives
  );
  const [isIncognito, setIsIncognito] = useState(participant.is_incognito);
  const [blockedPhoneInput, setBlockedPhoneInput] = useState("");
  const [blockedPhones, setBlockedPhones] = useState<string[]>(
    user.blocked_phones
  );
  const [outfitSavedMsg, setOutfitSavedMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSaveOutfit = () => {
    setOutfitSavedMsg(null);
    setErrorMsg(null);
    startTransition(async () => {
      const res = await updateLiveOutfitStatusAction({
        eventId: event.id,
        liveOutfitStatus,
        attendingFunctions,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setOutfitSavedMsg("Live outfit & functions updated!");
      await onMutated();
    });
  };

  const handleAddPhone = () => {
    const cleaned = blockedPhoneInput.trim();
    if (!cleaned || blockedPhones.includes(cleaned)) return;
    setBlockedPhones((prev) => [...prev, cleaned]);
    setBlockedPhoneInput("");
  };

  const handleSavePrivacy = () => {
    setSavedMsg(null);
    setErrorMsg(null);
    startTransition(async () => {
      const res = await updatePrivacyShieldAction({
        eventId: event.id,
        hideFromRelatives,
        isIncognito,
        blockedPhones,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSavedMsg("Privacy Shield & Incognito settings saved.");
      await onMutated();
    });
  };

  const handleLogout = () => {
    startTransition(async () => {
      await logoutSessionAction();
      router.push("/");
    });
  };

  return (
    <div className="space-y-4">
      {/* Digital Wedding Pass */}
      <Card className="overflow-hidden border-gold/60">
        <div className="bg-maroon px-5 py-4 text-ivory">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-gold">
              Official Wedding Pass
            </span>
            <Badge
              variant="gold"
              className="border-gold/50 bg-maroon-dark text-gold"
            >
              {participant.status}
            </Badge>
          </div>
          <h2 className="mt-1 font-serif text-lg font-bold">
            {event.couple_names}
          </h2>
          <p className="text-xs text-ivory/80">
            {event.venue_name}, {event.city}
          </p>
        </div>

        <div className="flex items-center gap-4 p-4">
          <img
            src={user.avatar_url}
            alt={user.full_name}
            className="h-20 w-16 rounded-2xl border border-gold object-cover"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate font-serif text-base font-bold text-charcoal">
                {user.full_name}
              </h3>
              {user.is_verified && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              )}
            </div>
            <p className="text-xs font-medium text-maroon">
              {participant.side === "BRIDE"
                ? "Team Bride (Ladkiwale)"
                : "Team Groom (Ladkewale)"}{" "}
              &middot; {participant.relation_tag}
            </p>
            <p className="text-xs text-stone-500">
              {user.profession} &middot; {user.city}
            </p>
          </div>
        </div>
      </Card>

      {/* Live Outfit / Spot-Me Status Updater */}
      <Card className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Shirt className="h-5 w-5 text-maroon" />
          <h3 className="font-serif text-base font-bold text-charcoal">
            Live Outfit &amp; Spot-Me Status
          </h3>
        </div>
        <Input
          value={liveOutfitStatus}
          onChange={(e) => setLiveOutfitStatus(e.target.value)}
          placeholder="e.g. Wearing ivory silk kurta • Near the Open Bar"
          maxLength={160}
        />
        <div className="flex flex-wrap gap-1.5">
          {event.sub_events.map((fnName) => {
            const active = attendingFunctions.includes(fnName);
            return (
              <button
                key={fnName}
                type="button"
                onClick={() =>
                  setAttendingFunctions((prev) =>
                    active
                      ? prev.length > 1
                        ? prev.filter((x) => x !== fnName)
                        : prev
                      : [...prev, fnName]
                  )
                }
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  active
                    ? "border-maroon bg-maroon text-ivory"
                    : "border-stone-300 bg-white text-stone-600"
                }`}
              >
                {fnName}
              </button>
            );
          })}
        </div>
        {outfitSavedMsg && (
          <p className="text-xs text-emerald-700">{outfitSavedMsg}</p>
        )}
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          onClick={handleSaveOutfit}
          disabled={isPending}
        >
          Update Spot-Me Status
        </Button>
      </Card>

      {/* Privacy Shield */}
      <Card className="space-y-3.5 p-4">
        <div className="flex items-center gap-2">
          <EyeOff className="h-5 w-5 text-maroon" />
          <h3 className="font-serif text-base font-bold text-charcoal">
            Indian Family Privacy Shield
          </h3>
        </div>

        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-stone-200 bg-ivory p-3">
          <div>
            <p className="text-sm font-semibold text-charcoal">
              Incognito / Selective Reveal
            </p>
            <p className="mt-0.5 text-xs text-stone-500">
              Blur your profile photo in Discover until you match.
            </p>
          </div>
          <input
            type="checkbox"
            checked={isIncognito}
            onChange={(e) => setIsIncognito(e.target.checked)}
            className="mt-1 h-5 w-5 accent-maroon"
          />
        </label>

        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-stone-200 bg-ivory p-3">
          <div>
            <p className="text-sm font-semibold text-charcoal">
              Hide my profile from relatives
            </p>
            <p className="mt-0.5 text-xs text-stone-500">
              Hides you from cousins &amp; family relations on your wedding side.
            </p>
          </div>
          <input
            type="checkbox"
            checked={hideFromRelatives}
            onChange={(e) => setHideFromRelatives(e.target.checked)}
            className="mt-1 h-5 w-5 accent-maroon"
          />
        </label>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-stone-700">
            Contact Blocklist (relatives / exes)
          </label>
          <div className="flex gap-2">
            <Input
              value={blockedPhoneInput}
              onChange={(e) => setBlockedPhoneInput(e.target.value)}
              placeholder="+91 98XXXXXXXX"
            />
            <Button type="button" variant="secondary" onClick={handleAddPhone}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          {blockedPhones.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {blockedPhones.map((ph) => (
                <span
                  key={ph}
                  className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-2.5 py-1 text-xs"
                >
                  {ph}
                  <button
                    type="button"
                    onClick={() =>
                      setBlockedPhones((prev) => prev.filter((x) => x !== ph))
                    }
                    aria-label={`Remove ${ph}`}
                  >
                    <Trash2 className="h-3 w-3 text-stone-500" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
        {savedMsg && <p className="text-xs text-emerald-700">{savedMsg}</p>}

        <Button
          type="button"
          className="w-full"
          onClick={handleSavePrivacy}
          disabled={isPending}
        >
          {isPending ? "Saving..." : "Save Privacy Shield"}
        </Button>
      </Card>

      <div className="flex items-start gap-2 rounded-2xl border border-gold/40 bg-gold-light/40 p-3 text-[11px] text-stone-600">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-maroon" />
        <p>
          Phone verification confirms OTP ownership only—always meet in public
          wedding spaces. Hosts never see your swipes or messages.
        </p>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={handleLogout}
      >
        <LogOut className="h-4 w-4" />
        Sign Out of Wedding Pass
      </Button>
    </div>
  );
}
