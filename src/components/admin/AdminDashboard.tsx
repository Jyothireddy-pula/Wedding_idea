"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  Download,
  HeartHandshake,
  Lock,
  LogOut,
  Plus,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  createEvent,
  getAdminDashboardState,
  logoutAdminAction,
  type AdminDashboardState,
} from "@/app/actions/wedding";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { APP_CONFIG } from "@/lib/config/app";

export function AdminDashboard({
  initialData,
}: {
  initialData: AdminDashboardState;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const qrRef = useRef<HTMLDivElement | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string>(
    initialData.events[0]?.id ?? ""
  );
  const [showCreate, setShowCreate] = useState(
    initialData.events.length === 0
  );
  const [baseUrl, setBaseUrl] = useState(APP_CONFIG.appUrl);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [coupleNames, setCoupleNames] = useState("");
  const [venue, setVenue] = useState("");
  const [weddingDate, setWeddingDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [expiresAt, setExpiresAt] = useState(() =>
    new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBaseUrl(
        process.env.NEXT_PUBLIC_APP_URL?.trim() || window.location.origin
      );
    }
  }, []);

  const stateQuery = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => getAdminDashboardState(),
    initialData,
    refetchInterval: 5000,
  });

  const data = stateQuery.data ?? initialData;
  const activeEvent =
    data.events.find((e) => e.id === selectedEventId) ?? data.events[0] ?? null;
  const counters = activeEvent ? data.countersByEvent[activeEvent.id] : undefined;
  const qrDeepLinkUrl = activeEvent
    ? `${baseUrl.replace(/\/$/, "")}/?pin=${activeEvent.event_pin}`
    : "";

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
      setCoupleNames("");
      setVenue("");
      setShowCreate(false);
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    });
  };

  const handleLogout = () => {
    startTransition(async () => {
      await logoutAdminAction();
      router.push("/admin/login");
      router.refresh();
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
      canvas.width = 900;
      canvas.height = 1120;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#FAF8F5";
        ctx.fillRect(0, 0, 900, 1120);
        ctx.strokeStyle = "#D4AF37";
        ctx.lineWidth = 10;
        ctx.strokeRect(32, 32, 836, 1056);

        ctx.fillStyle = "#7A1C24";
        ctx.textAlign = "center";
        ctx.font = "bold 42px Georgia, serif";
        ctx.fillText(activeEvent.couple_names, 450, 130);

        ctx.fillStyle = "#57534E";
        ctx.font = "24px sans-serif";
        ctx.fillText(activeEvent.venue, 450, 178);

        ctx.drawImage(img, 180, 230, 540, 540);

        ctx.fillStyle = "#7A1C24";
        ctx.font = "bold 22px sans-serif";
        ctx.fillText("SCAN OR ENTER 6-DIGIT EVENT PIN", 450, 845);
        ctx.font = "bold 56px monospace";
        ctx.fillText(activeEvent.event_pin.split("").join(" "), 450, 920);

        ctx.fillStyle = "#57534E";
        ctx.font = "18px sans-serif";
        ctx.fillText(qrDeepLinkUrl, 450, 995);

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
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-maroon">
            {data.adminName}
          </p>
          <div className="flex items-center gap-2">
            <HeartHandshake className="h-5 w-5 text-maroon" />
            <h1 className="font-serif text-2xl font-bold text-charcoal">
              Planner Dashboard
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowCreate((v) => !v)}
          >
            <Plus className="h-4 w-4" />
            New Event
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLogout}
            disabled={isPending}
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </header>

      {/* Event Selector Tabs */}
      {data.events.length > 0 && (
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
      )}

      {/* Create Wedding Event */}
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
                placeholder="e.g. Aarav & Kiara"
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
              {data.events.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </Button>
              )}
              <Button type="submit" className="flex-1" disabled={isPending}>
                {isPending ? "Creating..." : "Create Event & Generate QR"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {!activeEvent && !showCreate && (
        <Card className="p-8 text-center">
          <Calendar className="mx-auto mb-3 h-10 w-10 text-maroon/60" />
          <h2 className="font-serif text-lg font-bold text-charcoal">
            No wedding events yet
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Create your first wedding event to generate a printable QR code and
            6-digit PIN.
          </p>
          <Button
            type="button"
            className="mt-4"
            onClick={() => setShowCreate(true)}
          >
            Create Wedding Event
          </Button>
        </Card>
      )}

      {activeEvent && (
        <div className="space-y-5">
          {/* Simple Live Counter */}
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

          {/* Venue QR & PIN Card */}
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
                  value={qrDeepLinkUrl}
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
                <p className="mt-1 truncate text-[11px] text-stone-500">
                  {qrDeepLinkUrl}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  Closes {new Date(activeEvent.expires_at).toLocaleDateString()}
                </p>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="md"
                className="w-full"
                onClick={handleDownloadQr}
              >
                <Download className="h-4 w-4" />
                Download High-Res QR Poster
              </Button>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}
