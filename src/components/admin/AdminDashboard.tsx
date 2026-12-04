"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Download,
  HeartHandshake,
  Lock,
  Plus,
  QrCode,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  createEvent,
  getAdminDashboardState,
  type AdminDashboardState,
} from "@/app/actions/wedding";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { APP_CONFIG } from "@/lib/config/app";

export function AdminDashboard({
  initialData,
}: {
  initialData: AdminDashboardState;
}) {
  const queryClient = useQueryClient();
  const qrRef = useRef<HTMLDivElement | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string>(
    initialData.events[0]?.id ?? ""
  );
  const [showCreate, setShowCreate] = useState(false);
  const [origin, setOrigin] = useState(APP_CONFIG.appUrl);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Create Wedding Event form state
  const [coupleNames, setCoupleNames] = useState("Aarav & Kiara");
  const [venue, setVenue] = useState("Rambagh Palace, Jaipur");
  const [weddingDate, setWeddingDate] = useState(() =>
    new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10)
  );
  const [expiresAt, setExpiresAt] = useState(() =>
    new Date(Date.now() + 9 * 86400_000).toISOString().slice(0, 10)
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const stateQuery = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => getAdminDashboardState(),
    initialData,
    refetchInterval: 5000,
  });

  const data = stateQuery.data;
  const activeEvent =
    data.events.find((e) => e.id === selectedEventId) ?? data.events[0] ?? null;
  const counters = activeEvent ? data.countersByEvent[activeEvent.id] : undefined;
  const joinUrl = activeEvent ? `${origin}/app?pin=${activeEvent.event_pin}` : "";

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createEvent({
        coupleNames,
        venue,
        weddingDate,
        expiresAt,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSelectedEventId(res.event.id);
      setShowCreate(false);
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    });
  };

  const handleDownloadQr = () => {
    if (!qrRef.current || !activeEvent) return;
    const svgEl = qrRef.current.querySelector("svg");
    if (!svgEl) return;
    const svgString = new XMLSerializer().serializeToString(svgEl);
    const img = new Image();
    const svgUrl = URL.createObjectURL(
      new Blob([svgString], { type: "image/svg+xml;charset=utf-8" })
    );
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 880;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#FAF8F5";
        ctx.fillRect(0, 0, 720, 880);
        ctx.strokeStyle = "#D4AF37";
        ctx.lineWidth = 8;
        ctx.strokeRect(28, 28, 664, 824);

        ctx.fillStyle = "#7A1C24";
        ctx.textAlign = "center";
        ctx.font = "bold 36px Georgia, serif";
        ctx.fillText(activeEvent.couple_names, 360, 108);

        ctx.fillStyle = "#57534E";
        ctx.font = "20px sans-serif";
        ctx.fillText(activeEvent.venue, 360, 146);

        ctx.drawImage(img, 140, 190, 440, 440);

        ctx.fillStyle = "#7A1C24";
        ctx.font = "bold 20px sans-serif";
        ctx.fillText("6-DIGIT EVENT PIN", 360, 695);
        ctx.font = "bold 46px monospace";
        ctx.fillText(activeEvent.event_pin.split("").join(" "), 360, 755);

        const pngUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = pngUrl;
        link.download = `${activeEvent.event_pin}-wedding-qr.png`;
        link.click();
      }
      URL.revokeObjectURL(svgUrl);
    };
    img.src = svgUrl;
  };

  return (
    <main className="mx-auto min-h-screen max-w-xl px-4 py-6">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-maroon hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
          <div className="flex items-center gap-2">
            <HeartHandshake className="h-5 w-5 text-maroon" />
            <h1 className="font-serif text-2xl font-bold text-charcoal">
              Planner Admin
            </h1>
          </div>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setShowCreate((v) => !v)}
        >
          <Plus className="h-4 w-4" />
          New Event
        </Button>
      </header>

      {/* Event Tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        {data.events.map((ev) => (
          <button
            key={ev.id}
            type="button"
            onClick={() => setSelectedEventId(ev.id)}
            className={`rounded-2xl border px-3.5 py-2 text-xs font-semibold transition ${
              activeEvent?.id === ev.id
                ? "border-maroon bg-maroon text-gold"
                : "border-gold/40 bg-white text-charcoal"
            }`}
          >
            {ev.couple_names}
          </button>
        ))}
      </div>

      {/* 1. Create Wedding Event */}
      {showCreate && (
        <Card className="mb-5 space-y-4 p-5">
          <h2 className="font-serif text-lg font-bold text-maroon-dark">
            Create Wedding Event
          </h2>
          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Couple Names
              </label>
              <Input
                value={coupleNames}
                onChange={(e) => setCoupleNames(e.target.value)}
                placeholder="e.g. Rohan & Ananya"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Venue Name
              </label>
              <Input
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g. Taj Lake Palace, Udaipur"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Wedding Date
                </label>
                <Input
                  type="date"
                  value={weddingDate}
                  onChange={(e) => setWeddingDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Auto-Expiry Date
                </label>
                <Input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowCreate(false)}
              >
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={isPending}>
                {isPending ? "Creating..." : "Create Event & Generate QR"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {activeEvent && (
        <div className="space-y-5">
          {/* 3. Simple Live Counter (3 numbers only, zero chat access) */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-bold text-charcoal">
                Live Event Counter
              </h2>
              <Badge variant="neutral">
                <Lock className="h-3 w-3" /> Private — No Chat Access
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Card className="p-4 text-center">
                <p className="text-[11px] font-semibold uppercase text-stone-500">
                  Guests Joined
                </p>
                <p className="mt-1 font-serif text-2xl font-bold text-maroon">
                  {counters?.total_guests_joined ?? 0}
                </p>
              </Card>
              <Card className="p-4 text-center">
                <p className="text-[11px] font-semibold uppercase text-stone-500">
                  Active Singles
                </p>
                <p className="mt-1 font-serif text-2xl font-bold text-emerald-700">
                  {counters?.active_singles ?? 0}
                </p>
              </Card>
              <Card className="p-4 text-center">
                <p className="text-[11px] font-semibold uppercase text-stone-500">
                  Matches Made
                </p>
                <p className="mt-1 font-serif text-2xl font-bold text-gold-dark">
                  {counters?.matches_made ?? 0}
                </p>
              </Card>
            </div>
          </section>

          {/* 2. Venue QR & PIN Card */}
          <Card className="border-2 border-gold p-6 text-center">
            <div className="mx-auto max-w-xs space-y-3">
              <Badge variant="gold" className="mx-auto">
                <Sparkles className="h-3 w-3" /> Venue QR &amp; PIN Card
              </Badge>
              <h2 className="font-serif text-2xl font-bold text-maroon-dark">
                {activeEvent.couple_names}
              </h2>
              <p className="text-xs text-stone-600">{activeEvent.venue}</p>

              <div
                ref={qrRef}
                className="mx-auto inline-flex rounded-3xl border-2 border-gold/60 bg-ivory p-4"
              >
                <QRCodeSVG
                  value={joinUrl}
                  size={180}
                  bgColor="#FAF8F5"
                  fgColor="#7A1C24"
                  level="M"
                />
              </div>

              <div className="rounded-2xl border border-maroon/20 bg-ivory px-4 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  6-Digit Event PIN
                </p>
                <p className="font-mono text-2xl font-bold tracking-[0.28em] text-maroon">
                  {activeEvent.event_pin}
                </p>
                <p className="mt-1 text-[11px] text-stone-500">
                  Closes {new Date(activeEvent.expires_at).toLocaleDateString()}
                </p>
              </div>

              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  className="flex-1"
                  onClick={handleDownloadQr}
                >
                  <Download className="h-4 w-4" />
                  Download QR
                </Button>
                <Link href={`/app?pin=${activeEvent.event_pin}`} className="flex-1">
                  <Button type="button" size="md" className="w-full">
                    <QrCode className="h-4 w-4" />
                    Open Guest Flow
                  </Button>
                </Link>
              </div>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}
