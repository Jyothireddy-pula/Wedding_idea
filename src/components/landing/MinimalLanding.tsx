"use client";

import { CheckCircle2, Phone, QrCode, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  sendGuestOtp,
  validateEventPin,
  verifyGuestOtp,
} from "@/app/actions/wedding";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { APP_CONFIG } from "@/lib/config/app";
import type { WeddingEvent } from "@/lib/types/domain";

type VerifiedEventSummary = Pick<
  WeddingEvent,
  "id" | "couple_names" | "venue" | "wedding_date" | "event_pin" | "expires_at"
>;

export function MinimalLanding({
  initialPin,
  initialEvent,
  initialError,
}: {
  initialPin: string;
  initialEvent: VerifiedEventSummary | null;
  initialError: string | null;
}) {
  const router = useRouter();
  const initialDigits = Array.from({ length: 6 }, (_, i) => initialPin[i] ?? "");
  const [pinDigits, setPinDigits] = useState<string[]>(initialDigits);
  const [verifiedEvent, setVerifiedEvent] =
    useState<VerifiedEventSummary | null>(initialEvent);
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [isPending, startTransition] = useTransition();

  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

  const joinedPin = pinDigits.join("");

  // Auto-focus phone field when a valid ?pin= was pre-verified on load
  useEffect(() => {
    if (initialEvent) {
      phoneInputRef.current?.focus();
    }
  }, [initialEvent]);

  const runPinValidation = (candidatePin: string) => {
    setError(null);
    startTransition(async () => {
      const res = await validateEventPin(candidatePin);
      if (!res.ok) {
        setVerifiedEvent(null);
        setError(res.error);
        return;
      }
      setVerifiedEvent(res.event);
      setTimeout(() => phoneInputRef.current?.focus(), 50);
    });
  };

  const handleDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      const next = [...pinDigits];
      next[index] = "";
      setPinDigits(next);
      setVerifiedEvent(null);
      return;
    }

    // Handle paste of 6 digits into any box
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split("");
      const next = Array.from({ length: 6 }, (_, i) => chars[i] ?? "");
      setPinDigits(next);
      const nextStr = next.join("");
      if (nextStr.length === 6) {
        runPinValidation(nextStr);
      } else {
        digitRefs.current[Math.min(5, chars.length)]?.focus();
      }
      return;
    }

    const next = [...pinDigits];
    next[index] = clean[0]!;
    setPinDigits(next);
    if (index < 5) {
      digitRefs.current[index + 1]?.focus();
    }
    const nextStr = next.join("");
    if (nextStr.length === 6) {
      runPinValidation(nextStr);
    } else {
      setVerifiedEvent(null);
    }
  };

  const handleDigitKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !pinDigits[index] && index > 0) {
      digitRefs.current[index - 1]?.focus();
    }
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await sendGuestOtp({ eventPin: joinedPin, phone });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setVerifiedEvent(res.event);
      setPhone(res.phone);
      setOtpSent(true);
    });
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await verifyGuestOtp({
        eventPin: joinedPin,
        phone,
        otpCode,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(res.redirectTo);
      router.refresh();
    });
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-between px-5 py-10">
      <div className="space-y-6">
        <header className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-maroon text-gold shadow-sm">
            <Sparkles className="h-6 w-6" />
          </div>
          <Badge variant="gold" className="mx-auto">
            Private Wedding Community
          </Badge>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-charcoal">
            {APP_CONFIG.appName}
          </h1>
          <p className="text-sm leading-relaxed text-stone-600">
            Scan your wedding&apos;s venue QR or enter the 6-digit PIN to meet
            verified single guests attending the same celebration.
          </p>
        </header>

        {/* Screen 1: QR Autofill / PIN Entry + Phone OTP */}
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-maroon" />
            <h2 className="font-serif text-lg font-bold text-charcoal">
              Enter Wedding PIN
            </h2>
          </div>

          {/* 6-Digit PIN Boxes */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wide text-stone-600">
              6-Digit Event PIN
            </label>
            <div className="grid grid-cols-6 gap-2">
              {pinDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    digitRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  disabled={otpSent}
                  value={digit}
                  aria-label={`Event PIN digit ${idx + 1}`}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  className="h-12 w-full rounded-xl border border-stone-300 bg-white text-center font-mono text-lg font-bold text-maroon focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/15 disabled:bg-stone-100"
                />
              ))}
            </div>
          </div>

          {/* Verified Wedding Banner */}
          {verifiedEvent && (
            <div className="rounded-2xl border border-gold bg-gold-light/60 px-4 py-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified Wedding Room
              </div>
              <p className="mt-0.5 font-serif text-base font-bold text-maroon-dark">
                Welcome to {verifiedEvent.couple_names}&apos;s Wedding
              </p>
              <p className="text-xs text-stone-600">{verifiedEvent.venue}</p>
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          {/* Phone Number & SMS OTP Form */}
          <form
            onSubmit={otpSent ? handleVerifyOtp : handleSendOtp}
            className="space-y-3"
          >
            <div>
              <label
                htmlFor="guest-phone"
                className="mb-1 block text-xs font-semibold text-stone-600"
              >
                Mobile Number (+91 default)
              </label>
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute left-3 inline-flex items-center gap-1 text-xs font-semibold text-stone-500">
                  <Phone className="h-3.5 w-3.5" /> +91
                </span>
                <Input
                  id="guest-phone"
                  ref={phoneInputRef}
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98765 43210"
                  className="pl-16"
                  disabled={otpSent}
                  required
                />
              </div>
            </div>

            {otpSent && (
              <div>
                <label
                  htmlFor="guest-otp"
                  className="mb-1 block text-xs font-semibold text-stone-600"
                >
                  6-Digit SMS OTP
                </label>
                <Input
                  id="guest-otp"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  maxLength={6}
                  inputMode="numeric"
                  placeholder="••••••"
                  className="font-mono text-lg tracking-[0.25em]"
                  autoFocus
                  required
                />
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={isPending || joinedPin.length !== 6}
            >
              {isPending
                ? "Verifying..."
                : otpSent
                ? "Verify SMS OTP & Continue"
                : "Send 6-Digit SMS OTP"}
            </Button>

            {otpSent && (
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setOtpCode("");
                }}
                className="block w-full text-center text-xs font-medium text-maroon hover:underline"
              >
                Change phone number
              </button>
            )}
          </form>
        </Card>
      </div>

      {/* Subtle Planner Login Link */}
      <footer className="mt-10 border-t border-gold/30 pt-4 text-center text-xs text-stone-500">
        <p>
          {APP_CONFIG.appName} &middot;{" "}
          <Link
            href="/admin/login"
            className="font-medium text-maroon underline-offset-2 hover:underline"
          >
            Wedding Planner Login
          </Link>
        </p>
      </footer>
    </main>
  );
}
