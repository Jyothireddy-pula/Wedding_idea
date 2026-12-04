"use client";

import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import {
  enterDemoGuestAction,
  joinEventWithPinAction,
  sendOtpAction,
} from "@/app/actions/wedding";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";
import { DEMO_CREDENTIALS } from "@/lib/seed";
import type { GuestGender, WeddingEvent, WeddingSide } from "@/lib/types/domain";

const ICEBREAKER_PROMPTS = [
  "Find me near the...",
  "My signature wedding move is...",
  "Negotiate joota chupai with me over...",
  "Best Sangeet memory so far...",
];

const RELATION_OPTIONS = [
  "Bride's Childhood Friend",
  "Bride's College Friend",
  "Bride's Cousin",
  "Groom's College Roommate",
  "Groom's Cousin",
  "Family Friend",
  "Work Colleague",
];

export function OnboardingWizard({ event }: { event: WeddingEvent }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Step 1: PIN & OTP
  const [eventPin, setEventPin] = useState<string>(event.event_pin);
  const [phone, setPhone] = useState<string>("+919876500111");
  const [otpSentHint, setOtpSentHint] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState<string>(DEMO_CREDENTIALS.demoOtpCode);

  // Step 2: Selfie Verification
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | undefined>(
    undefined
  );
  const [selfieVerified, setSelfieVerified] = useState(false);

  // Step 3: Wedding Context & Functions
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("1998-05-15");
  const [gender, setGender] = useState<GuestGender>("WOMAN");
  const [city, setCity] = useState("Mumbai");
  const [profession, setProfession] = useState("");
  const [side, setSide] = useState<WeddingSide>("BRIDE");
  const [relationTag, setRelationTag] = useState(RELATION_OPTIONS[0]!);
  const [attendingFunctions, setAttendingFunctions] = useState<string[]>(
    event.sub_events
  );

  // Step 4: Live Outfit, Icebreaker, Incognito & Socials
  const [liveOutfitStatus, setLiveOutfitStatus] = useState(
    "Wearing festive attire • Near the Courtyard"
  );
  const [isIncognito, setIsIncognito] = useState(false);
  const [icebreakerPrompt, setIcebreakerPrompt] = useState(
    ICEBREAKER_PROMPTS[0]!
  );
  const [icebreakerAnswer, setIcebreakerAnswer] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");

  const handleSendOtp = () => {
    setError(null);
    startTransition(async () => {
      const res = await sendOtpAction(phone);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setPhone(res.phone);
      setOtpSentHint(res.demoHint);
    });
  };

  const handleDemoBypass = () => {
    startTransition(async () => {
      const res = await enterDemoGuestAction();
      if (res.ok) router.push(res.redirectTo);
    });
  };

  const startLiveCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 480, height: 480 },
      });
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setError(
        "Camera permission unavailable here. Use the prototype liveness verification below."
      );
    }
  };

  const captureLiveSelfie = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 400;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, 320, 400);
      setSelfieDataUrl(canvas.toDataURL("image/jpeg", 0.78));
      setSelfieVerified(true);
    }
    const stream = video.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    setCameraActive(false);
  };

  const handleCompleteOnboarding = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await joinEventWithPinAction({
        qrSlug: event.qr_slug,
        eventPin,
        phone,
        otpCode,
        fullName,
        gender,
        dob,
        city,
        profession,
        side,
        relationTag,
        attendingFunctions,
        liveOutfitStatus,
        isIncognito,
        icebreakerPrompt,
        icebreakerAnswer,
        instagramHandle,
        linkedinUrl,
        avatarDataUrl: selfieDataUrl,
        selfieVerified: true,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(res.redirectTo);
    });
  };

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-6">
      <div className="mb-5 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-medium text-maroon hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <Badge variant="gold">Step {step} of 4</Badge>
      </div>

      <Card className="mb-4 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-maroon">
          Welcome to
        </p>
        <h1 className="font-serif text-xl font-bold text-charcoal">
          {event.couple_names}
        </h1>
        <p className="mt-0.5 text-xs text-stone-600">
          {event.venue_name}, {event.city}
        </p>
      </Card>

      {/* Progress Bar */}
      <div className="mb-5 grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((s) => (
          <div
            key={s}
            className={`h-1.5 rounded-full transition-colors ${
              s <= step ? "bg-maroon" : "bg-stone-200"
            }`}
          />
        ))}
      </div>

      {error && (
        <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {step === 1 && (
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-maroon" />
            <h2 className="font-serif text-lg font-semibold">
              1. Event PIN &amp; Phone OTP
            </h2>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">
              6-Digit Venue PIN
            </label>
            <Input
              value={eventPin}
              onChange={(e) => setEventPin(e.target.value)}
              maxLength={6}
              inputMode="numeric"
              placeholder="241208"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">
              Mobile Number (+91 India or Intl)
            </label>
            <div className="flex gap-2">
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleSendOtp}
                disabled={isPending}
              >
                Send OTP
              </Button>
            </div>
            {otpSentHint && (
              <p className="mt-1.5 text-xs font-medium text-emerald-700">
                {otpSentHint}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">
              Enter 6-Digit OTP
            </label>
            <Input
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              maxLength={6}
              inputMode="numeric"
              placeholder="123456"
            />
          </div>

          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={() => {
              if (!/^\d{6}$/.test(eventPin)) {
                setError("Enter the 6-digit event PIN.");
                return;
              }
              if (otpCode !== DEMO_CREDENTIALS.demoOtpCode) {
                setError(
                  `Use prototype OTP ${DEMO_CREDENTIALS.demoOtpCode} to continue.`
                );
                return;
              }
              setError(null);
              setStep(2);
            }}
          >
            Verify &amp; Continue
          </Button>

          <Button
            type="button"
            variant="gold"
            size="md"
            className="w-full"
            onClick={handleDemoBypass}
            disabled={isPending}
          >
            <UserCheck className="h-4 w-4" />
            1-Click Demo Bypass (Enter as Kabir)
          </Button>
        </Card>
      )}

      {step === 2 && (
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-maroon" />
            <h2 className="font-serif text-lg font-semibold">
              2. Mandatory Live Selfie Verification
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-stone-600">
            Every guest completes a quick live selfie check to keep this wedding
            space authentic and catfish-free.
          </p>

          {cameraActive && (
            <div className="space-y-3 text-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="mx-auto h-64 w-52 rounded-3xl border-2 border-gold object-cover"
              />
              <Button type="button" onClick={captureLiveSelfie}>
                Capture Live Selfie
              </Button>
            </div>
          )}

          {selfieDataUrl && !cameraActive && (
            <div className="text-center">
              <img
                src={selfieDataUrl}
                alt="Captured selfie"
                className="mx-auto h-52 w-40 rounded-3xl border-2 border-emerald-500 object-cover"
              />
              <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Liveness Verified
              </p>
            </div>
          )}

          {!cameraActive && (
            <div className="space-y-2.5">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={startLiveCamera}
              >
                <Camera className="h-4 w-4" />
                Open Live Camera
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => {
                  setSelfieVerified(true);
                  setError(null);
                }}
              >
                <ShieldCheck className="h-4 w-4" />
                {selfieVerified
                  ? "Liveness Badge Verified ✓"
                  : "Run Prototype Liveness Check"}
              </Button>
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep(1)}
              className="flex-1"
            >
              Back
            </Button>
            <Button
              type="button"
              className="flex-[2]"
              disabled={!selfieVerified}
              onClick={() => setStep(3)}
            >
              Continue
            </Button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card className="space-y-4 p-5">
          <h2 className="font-serif text-lg font-semibold">
            3. Wedding Context &amp; Functions
          </h2>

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

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">
              Full Name
            </label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Aditi Sharma"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Date of Birth (18+)
              </label>
              <Input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Gender
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as GuestGender)}
                className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="WOMAN">Woman</option>
                <option value="MAN">Man</option>
                <option value="NON_BINARY">Non-Binary</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                City
              </label>
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mumbai"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Profession
              </label>
              <Input
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                placeholder="Architect"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">
              Relationship to Couple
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
            <label className="mb-1.5 block text-xs font-semibold text-stone-600">
              Functions You Are Attending
            </label>
            <div className="flex flex-wrap gap-1.5">
              {event.sub_events.map((fnName) => {
                const selected = attendingFunctions.includes(fnName);
                return (
                  <button
                    key={fnName}
                    type="button"
                    onClick={() =>
                      setAttendingFunctions((prev) =>
                        selected
                          ? prev.length > 1
                            ? prev.filter((x) => x !== fnName)
                            : prev
                          : [...prev, fnName]
                      )
                    }
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      selected
                        ? "border-maroon bg-maroon text-ivory"
                        : "border-stone-300 bg-white text-stone-600"
                    }`}
                  >
                    {fnName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep(2)}
              className="flex-1"
            >
              Back
            </Button>
            <Button
              type="button"
              className="flex-[2]"
              onClick={() => {
                if (!fullName.trim() || !profession.trim()) {
                  setError("Please enter your name and profession.");
                  return;
                }
                setError(null);
                setStep(4);
              }}
            >
              Next: Outfit &amp; Prompts
            </Button>
          </div>
        </Card>
      )}

      {step === 4 && (
        <form onSubmit={handleCompleteOnboarding}>
          <Card className="space-y-4 p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-maroon" />
              <h2 className="font-serif text-lg font-semibold">
                4. Live Outfit, Icebreaker &amp; Privacy
              </h2>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Live Outfit / Spot-Me Status
              </label>
              <Input
                value={liveOutfitStatus}
                onChange={(e) => setLiveOutfitStatus(e.target.value)}
                placeholder="e.g. Wearing emerald green lehenga • Near the Chaat counter"
                maxLength={160}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Choose Icebreaker Prompt
              </label>
              <select
                value={icebreakerPrompt}
                onChange={(e) => setIcebreakerPrompt(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
              >
                {ICEBREAKER_PROMPTS.map((prompt) => (
                  <option key={prompt} value={prompt}>
                    {prompt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Your Answer
              </label>
              <Textarea
                rows={2}
                value={icebreakerAnswer}
                onChange={(e) => setIcebreakerAnswer(e.target.value)}
                placeholder="e.g. Paneer Tikka Counter / Open Bar / Sangeet Dance Floor"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Instagram (Optional)
                </label>
                <Input
                  value={instagramHandle}
                  onChange={(e) => setInstagramHandle(e.target.value)}
                  placeholder="@yourhandle"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  LinkedIn URL (Optional)
                </label>
                <Input
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                />
              </div>
            </div>
            <p className="text-[11px] text-stone-500">
              Social handles stay hidden until you mutually match and choose to
              share.
            </p>

            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-gold/40 bg-ivory p-3">
              <div className="flex items-start gap-2">
                <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-maroon" />
                <div>
                  <p className="text-xs font-semibold text-charcoal">
                    Incognito / Selective Reveal
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Keep my photo blurred in Discover until I swipe right on someone.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isIncognito}
                onChange={(e) => setIsIncognito(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-maroon"
              />
            </label>

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep(3)}
                className="flex-1"
              >
                Back
              </Button>
              <Button
                type="submit"
                size="lg"
                className="flex-[2]"
                disabled={isPending}
              >
                {isPending ? "Entering Wedding Room..." : "Enter Celebration"}
              </Button>
            </div>
          </Card>
        </form>
      )}
    </main>
  );
}
