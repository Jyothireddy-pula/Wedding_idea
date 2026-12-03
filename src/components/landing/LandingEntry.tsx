"use client";

import {
  Camera,
  HeartHandshake,
  QrCode,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  enterDemoGuestAction,
  enterDemoPlannerAction,
  lookupEventBySlugAction,
} from "@/app/actions/wedding";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { APP_CONFIG } from "@/lib/config/app";
import { DEMO_CREDENTIALS } from "@/lib/seed";

interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

export function LandingEntry() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [qrSlug, setQrSlug] = useState<string>(DEMO_CREDENTIALS.qrSlug);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!scannerOpen) return;

    let active = true;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    const startScanner = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: {
              formats: string[];
            }) => BarcodeDetectorLike;
          }
        ).BarcodeDetector;

        if (BarcodeDetectorCtor && videoRef.current) {
          const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
          timer = setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(videoRef.current);
              const raw = codes[0]?.rawValue;
              if (raw) {
                const match = /\/join\/([a-z0-9-]+)/i.exec(raw);
                const slug = match?.[1] ?? raw.trim().toLowerCase();
                setQrSlug(slug);
                setScannerOpen(false);
                router.push(`/join/${slug}`);
              }
            } catch {
              // Ignore frame decode errors
            }
          }, 500);
        } else {
          setCameraNotice(
            "Camera preview ready. If your browser lacks native QR decode, tap Use Seeded QR below."
          );
        }
      } catch {
        if (active) {
          setCameraNotice(
            "Camera unavailable here — tap Use Seeded QR or enter your wedding room code."
          );
        }
      }
    };

    startScanner();

    return () => {
      active = false;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scannerOpen, router]);

  const handleCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await lookupEventBySlugAction(qrSlug);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/join/${res.event.qr_slug}`);
    });
  };

  const handleInstantGuestDemo = () => {
    setError(null);
    startTransition(async () => {
      const res = await enterDemoGuestAction();
      if (res.ok) router.push(res.redirectTo);
    });
  };

  const handlePlannerDemo = () => {
    setError(null);
    startTransition(async () => {
      const res = await enterDemoPlannerAction();
      if (res.ok) router.push(res.redirectTo);
    });
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-between px-4 py-7">
      <div className="space-y-6">
        <header className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-maroon text-gold shadow-md">
            <Sparkles className="h-6 w-6" />
          </div>
          <Badge variant="gold" className="mx-auto">
            Invite-Only Indian Wedding Matchmaking
          </Badge>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-maroon-dark">
            {APP_CONFIG.appName}
          </h1>
          <p className="text-sm leading-relaxed text-stone-600">
            Meet verified single guests at your wedding—scoped strictly to your
            event, with Ladkiwale &amp; Ladkewale context and zero public profiles.
          </p>
        </header>

        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-maroon" />
              <h2 className="font-serif text-lg font-semibold text-charcoal">
                Venue Check-In
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setCameraNotice(null);
                setScannerOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-maroon hover:bg-maroon/5"
            >
              <Camera className="h-3.5 w-3.5" />
              {scannerOpen ? "Hide Scanner" : "Scan Venue QR"}
            </button>
          </div>

          {scannerOpen && (
            <div className="rounded-2xl border border-dashed border-gold bg-ivory p-4 text-center">
              <div className="mx-auto mb-2 h-40 w-40 overflow-hidden rounded-2xl border-2 border-maroon/40 bg-charcoal">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
              </div>
              <p className="text-xs text-stone-600">
                {cameraNotice ??
                  "Point your camera at the wedding welcome standee QR code."}
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => {
                  setQrSlug(DEMO_CREDENTIALS.qrSlug);
                  setScannerOpen(false);
                }}
              >
                Use Seeded QR ({DEMO_CREDENTIALS.qrSlug})
              </Button>
            </div>
          )}

          <form onSubmit={handleCheckIn} className="space-y-3">
            <div>
              <label
                htmlFor="qr-slug"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-600"
              >
                Wedding Room Code
              </label>
              <Input
                id="qr-slug"
                value={qrSlug}
                onChange={(e) => setQrSlug(e.target.value)}
                placeholder="e.g. rohan-ananya-udaipur"
                required
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={isPending}
            >
              {isPending ? "Checking Wedding Room..." : "Join With Venue PIN"}
            </Button>
          </form>

          <div className="rounded-2xl bg-gold-light/70 px-3.5 py-2.5 text-xs text-maroon-dark">
            <span className="font-semibold">Demo Wedding PIN:</span>{" "}
            <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono font-bold">
              {DEMO_CREDENTIALS.eventPin}
            </code>{" "}
            &middot; OTP:{" "}
            <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono font-bold">
              {DEMO_CREDENTIALS.demoOtpCode}
            </code>
          </div>
        </Card>

        <Card className="space-y-3 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Instant Prototype Mode
          </p>
          <Button
            type="button"
            variant="gold"
            size="lg"
            className="w-full"
            onClick={handleInstantGuestDemo}
            disabled={isPending}
          >
            <UserCheck className="h-4 w-4" />
            Enter Demo as Kabir Malhotra (Guest)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            className="w-full"
            onClick={handlePlannerDemo}
            disabled={isPending}
          >
            <HeartHandshake className="h-4 w-4" />
            Wedding Planner / Host Dashboard
          </Button>
        </Card>

        <div className="grid grid-cols-3 gap-2 text-center text-[11px] text-stone-600">
          <div className="rounded-2xl border border-gold/20 bg-white/80 p-2.5">
            <ShieldCheck className="mx-auto mb-1 h-4 w-4 text-maroon" />
            Relative Shield
          </div>
          <div className="rounded-2xl border border-gold/20 bg-white/80 p-2.5">
            <Camera className="mx-auto mb-1 h-4 w-4 text-maroon" />
            Selfie Verified
          </div>
          <div className="rounded-2xl border border-gold/20 bg-white/80 p-2.5">
            <Sparkles className="mx-auto mb-1 h-4 w-4 text-maroon" />
            Auto-Expires
          </div>
        </div>
      </div>

      <footer className="mt-8 text-center text-[11px] text-stone-500">
        {APP_CONFIG.appName} &middot; Private event communities. Auto-closes after
        the Vidaai.
      </footer>
    </main>
  );
}
