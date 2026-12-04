"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CreditCard,
  Download,
  HeartHandshake,
  Lock,
  Plus,
  Printer,
  QrCode,
  Shield,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  createEventAction,
  enterDemoPlannerAction,
  getPlannerDashboardAction,
  moderateParticipantAction,
  toggleEventApprovalModeAction,
} from "@/app/actions/wedding";
import { DemoSwitcher } from "@/components/shared/DemoSwitcher";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { APP_CONFIG } from "@/lib/config/app";
import {
  PLAN_TIERS,
  type EventAnalytics,
  type Organization,
  type PendingParticipantCard,
  type PlanTier,
  type WeddingEvent,
} from "@/lib/types/domain";

const SUB_EVENT_OPTIONS = ["Mehendi", "Haldi", "Sangeet", "Pheras", "Reception"];

export function PlannerDashboard({
  initialData,
}: {
  initialData: {
    authenticated: boolean;
    organization: Organization | null;
    events: WeddingEvent[];
    analyticsByEvent: Record<string, EventAnalytics>;
    queueByEvent: Record<string, PendingParticipantCard[]>;
  };
}) {
  const queryClient = useQueryClient();
  const qrContainerRef = useRef<HTMLDivElement | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string>(
    initialData.events[0]?.id ?? ""
  );
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [razorpayPromptOpen, setRazorpayPromptOpen] = useState(false);
  const [origin, setOrigin] = useState(APP_CONFIG.appUrl);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Create Event Form
  const [coupleNames, setCoupleNames] = useState("Aarav & Kiara's Udaipur Wedding");
  const [venueName, setVenueName] = useState("Rambagh Palace");
  const [city, setCity] = useState("Jaipur");
  const [planTier, setPlanTier] = useState<PlanTier>("GRAND");
  const [geoFenceRadiusM, setGeoFenceRadiusM] = useState(400);
  const [venueLat, setVenueLat] = useState("26.8982");
  const [venueLng, setVenueLng] = useState("75.8082");
  const [startDateInput, setStartDateInput] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [requireApproval, setRequireApproval] = useState(true);
  const [subEvents, setSubEvents] = useState<string[]>([
    "Mehendi",
    "Sangeet",
    "Pheras",
    "Reception",
  ]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const dashboardQuery = useQuery({
    queryKey: ["planner-dashboard"],
    queryFn: () => getPlannerDashboardAction(),
    initialData,
    refetchInterval: 5000,
  });

  const data = dashboardQuery.data;
  const activeEvent =
    data.events.find((e) => e.id === selectedEventId) ?? data.events[0] ?? null;

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["planner-dashboard"] });
  };

  if (!data.authenticated) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
        <Card className="space-y-4 p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-maroon text-gold">
            <HeartHandshake className="h-6 w-6" />
          </div>
          <Badge variant="gold" className="mx-auto">
            B2B Wedding Planner Portal
          </Badge>
          <h1 className="font-serif text-2xl font-bold text-charcoal">
            {APP_CONFIG.appName} Planner Studio
          </h1>
          <p className="text-xs leading-relaxed text-stone-600">
            Create multi-function wedding spaces, print table tent QR cards,
            manage host approval queues, and view anonymized real-time metrics.
          </p>
          <Button
            size="lg"
            className="w-full"
            disabled={isPending}
            onClick={() => {
              startTransition(async () => {
                await enterDemoPlannerAction();
                await refresh();
              });
            }}
          >
            Enter Demo Planner Studio
          </Button>
          <Link href="/" className="block text-xs font-medium text-maroon underline">
            Back to Guest Check-In
          </Link>
        </Card>
      </main>
    );
  }

  const analytics = activeEvent ? data.analyticsByEvent[activeEvent.id] : undefined;
  const queue = activeEvent ? data.queueByEvent[activeEvent.id] ?? [] : [];
  const joinUrl = activeEvent ? `${origin}/join/${activeEvent.qr_slug}` : "";

  const brideCount = analytics?.bride_side_count ?? 0;
  const groomCount = analytics?.groom_side_count ?? 0;
  const totalSideCount = Math.max(1, brideCount + groomCount);
  const bridePct = Math.round((brideCount / totalSideCount) * 100);

  const handleDownloadQrSvg = () => {
    if (!qrContainerRef.current || !activeEvent) return;
    const svgEl = qrContainerRef.current.querySelector("svg");
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgBlob = new Blob([serializer.serializeToString(svgEl)], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(svgBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeEvent.qr_slug}-qr.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  /**
   * Renders a high-resolution 900x1200 wedding-themed Printable Table Tent-Card PNG
   * ready for bar counters and welcome desks.
   */
  const handleDownloadTentCardPng = () => {
    if (!qrContainerRef.current || !activeEvent) return;
    const svgEl = qrContainerRef.current.querySelector("svg");
    if (!svgEl) return;

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const img = new Image();
    const svgUrl = URL.createObjectURL(
      new Blob([svgString], { type: "image/svg+xml;charset=utf-8" })
    );

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 900;
      canvas.height = 1200;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        // Ivory background + Maroon & Gold border
        ctx.fillStyle = "#FAF8F5";
        ctx.fillRect(0, 0, 900, 1200);
        ctx.strokeStyle = "#D4AF37";
        ctx.lineWidth = 10;
        ctx.strokeRect(36, 36, 828, 1128);
        ctx.strokeStyle = "#7A1C24";
        ctx.lineWidth = 4;
        ctx.strokeRect(52, 52, 796, 1096);

        // Header
        ctx.fillStyle = "#7A1C24";
        ctx.textAlign = "center";
        ctx.font = "bold 24px Georgia, serif";
        ctx.fillText(APP_CONFIG.appName.toUpperCase(), 450, 120);

        ctx.fillStyle = "#1E1E1E";
        ctx.font = "bold 42px Georgia, serif";
        ctx.fillText(activeEvent.couple_names.slice(0, 34), 450, 190);

        ctx.fillStyle = "#57534E";
        ctx.font = "22px sans-serif";
        ctx.fillText(`${activeEvent.venue_name}, ${activeEvent.city}`, 450, 232);

        // Tagline
        ctx.fillStyle = "#7A1C24";
        ctx.font = "italic 24px Georgia, serif";
        ctx.fillText(
          "Single? Scan to find your wedding plus-one before the Vidaai",
          450,
          292
        );

        // QR Code
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(210, 340, 480, 480);
        ctx.strokeStyle = "#D4AF37";
        ctx.lineWidth = 4;
        ctx.strokeRect(210, 340, 480, 480);
        ctx.drawImage(img, 240, 370, 420, 420);

        // PIN Box
        ctx.fillStyle = "#FBF4DE";
        ctx.fillRect(200, 870, 500, 130);
        ctx.fillStyle = "#57534E";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText("6-DIGIT VENUE PIN", 450, 912);
        ctx.fillStyle = "#7A1C24";
        ctx.font = "bold 48px monospace";
        ctx.fillText(activeEvent.event_pin.split("").join(" "), 450, 968);

        ctx.fillStyle = "#57534E";
        ctx.font = "18px sans-serif";
        ctx.fillText(joinUrl, 450, 1060);

        const pngUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = pngUrl;
        link.download = `${activeEvent.qr_slug}-table-tent-card.png`;
        link.click();
      }
      URL.revokeObjectURL(svgUrl);
    };
    img.src = svgUrl;
  };

  const finalizeCreateEvent = (paymentId?: string) => {
    setError(null);
    startTransition(async () => {
      const res = await createEventAction({
        coupleNames,
        venueName,
        city,
        planTier,
        geoFenceRadiusM,
        venueLat: venueLat ? Number(venueLat) : null,
        venueLng: venueLng ? Number(venueLng) : null,
        subEvents,
        startDate: new Date(`${startDateInput}T10:00:00Z`).toISOString(),
        expiresInDays,
        requireApproval,
        mockRazorpayPaymentId: paymentId,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setRazorpayPromptOpen(false);
      setSelectedEventId(res.event.id);
      setShowCreateForm(false);
      await refresh();
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRazorpayPromptOpen(true);
  };

  const selectedTierSpec = PLAN_TIERS[planTier];

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-6">
      {/* Top Bar */}
      <header className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-maroon">
            {data.organization?.name ?? "Royal Udaipur Celebrations"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-serif text-2xl font-bold text-charcoal">
              Planner Studio
            </h1>
            <Badge variant="gold">
              {data.organization?.event_credits ?? 0} Credits
            </Badge>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DemoSwitcher currentRole="planner" />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowCreateForm((v) => !v)}
          >
            <Plus className="h-4 w-4" />
            New Wedding
          </Button>
        </div>
      </header>

      {/* Event Selector Pills */}
      {data.events.length > 0 && (
        <div className="no-print mb-5 flex flex-wrap gap-2">
          {data.events.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => setSelectedEventId(ev.id)}
              className={`rounded-2xl border px-3.5 py-2 text-xs font-semibold transition ${
                activeEvent?.id === ev.id
                  ? "border-maroon bg-maroon text-gold shadow-sm"
                  : "border-gold/40 bg-white text-charcoal hover:bg-ivory"
              }`}
            >
              {ev.couple_names}
            </button>
          ))}
        </div>
      )}

      {/* Create Wedding Modal / Card */}
      {showCreateForm && (
        <Card className="no-print mb-6 space-y-4 border-maroon/30 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-maroon-dark">
              Create Multi-Function Wedding Workspace
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-stone-500"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <form onSubmit={handleCreateSubmit} className="space-y-3.5">
            {/* B2B Plan Tier Selector */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                Select Wedding Plan Tier
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["INTIMATE", "GRAND", "ROYAL"] as const).map((tierKey) => {
                  const spec = PLAN_TIERS[tierKey];
                  const active = planTier === tierKey;
                  return (
                    <button
                      key={tierKey}
                      type="button"
                      onClick={() => setPlanTier(tierKey)}
                      className={`rounded-2xl border p-2.5 text-left transition ${
                        active
                          ? "border-maroon bg-maroon/10 text-maroon-dark"
                          : "border-stone-200 bg-white"
                      }`}
                    >
                      <p className="text-xs font-bold">{spec.label}</p>
                      <p className="text-[10px] text-stone-600">
                        {spec.guestCapLabel}
                      </p>
                      <p className="mt-1 font-mono text-xs font-bold text-maroon">
                        ₹{spec.priceInr.toLocaleString("en-IN")}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600">
                Couple Names
              </label>
              <Input
                value={coupleNames}
                onChange={(e) => setCoupleNames(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Venue Name
                </label>
                <Input
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  City
                </label>
                <Input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Start Date
                </label>
                <Input
                  type="date"
                  value={startDateInput}
                  onChange={(e) => setStartDateInput(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Geo-Fence (m)
                </label>
                <Input
                  type="number"
                  min={50}
                  max={10000}
                  value={geoFenceRadiusM}
                  onChange={(e) =>
                    setGeoFenceRadiusM(Math.max(50, Number(e.target.value) || 300))
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Venue Lat
                </label>
                <Input
                  value={venueLat}
                  onChange={(e) => setVenueLat(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Auto-Expire (Days)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={expiresInDays}
                  onChange={(e) =>
                    setExpiresInDays(Math.max(1, Number(e.target.value) || 7))
                  }
                />
              </div>
            </div>

            <input type="hidden" value={venueLng} readOnly />

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                Sub-Events Included
              </label>
              <div className="flex flex-wrap gap-2">
                {SUB_EVENT_OPTIONS.map((item) => {
                  const active = subEvents.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() =>
                        setSubEvents((prev) =>
                          active
                            ? prev.length > 1
                              ? prev.filter((x) => x !== item)
                              : prev
                            : [...prev, item]
                        )
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        active
                          ? "border-maroon bg-maroon text-ivory"
                          : "border-stone-300 bg-white text-stone-600"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium text-charcoal">
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
                className="h-4 w-4 accent-maroon"
              />
              Enable Host Approval Mode (hold new guests for moderation)
            </label>

            <Button type="submit" size="lg" className="w-full" disabled={isPending}>
              <CreditCard className="h-4 w-4" />
              Continue to Razorpay Checkout ({selectedTierSpec.label})
            </Button>
          </form>

          {razorpayPromptOpen && (
            <div className="rounded-2xl border-2 border-gold bg-ivory p-4 space-y-3">
              <div className="flex items-center justify-between">
                <Badge variant="gold">Razorpay Test Checkout</Badge>
                <span className="font-mono text-sm font-bold text-maroon">
                  ₹{selectedTierSpec.priceInr.toLocaleString("en-IN")}
                </span>
              </div>
              <p className="text-xs text-stone-600">
                Plan: <span className="font-semibold">{selectedTierSpec.label}</span>{" "}
                ({selectedTierSpec.guestCapLabel}) &middot; Auto-expires{" "}
                {expiresInDays} days post-wedding.
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="gold"
                  className="flex-1"
                  disabled={isPending}
                  onClick={() =>
                    finalizeCreateEvent(`pay_test_${Date.now()}`)
                  }
                >
                  {isPending ? "Activating..." : "Complete Mock Razorpay Payment"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => finalizeCreateEvent()}
                >
                  Use 1 Agency Credit
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {activeEvent && (
        <div className="space-y-5">
          {/* Privacy-First Anonymized Analytics */}
          <section className="no-print space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-bold text-charcoal">
                Privacy-First Analytics
              </h2>
              <Badge variant="neutral">
                <Lock className="h-3 w-3" /> Zero Private Chat Access
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card className="p-3.5">
                <p className="text-[11px] font-semibold uppercase text-stone-500">
                  Checked-In
                </p>
                <p className="mt-1 font-serif text-2xl font-bold text-maroon">
                  {analytics?.total_guests_joined ?? 0}
                </p>
              </Card>
              <Card className="p-3.5">
                <p className="text-[11px] font-semibold uppercase text-stone-500">
                  Active Singles
                </p>
                <p className="mt-1 font-serif text-2xl font-bold text-emerald-700">
                  {analytics?.active_singles ?? 0}
                </p>
              </Card>
              <Card className="p-3.5">
                <p className="text-[11px] font-semibold uppercase text-stone-500">
                  Matches Made
                </p>
                <p className="mt-1 font-serif text-2xl font-bold text-gold-dark">
                  {analytics?.matches_made ?? 0}
                </p>
              </Card>
              <Card className="p-3.5">
                <p className="text-[11px] font-semibold uppercase text-stone-500">
                  Pending Queue
                </p>
                <p className="mt-1 font-serif text-2xl font-bold text-charcoal">
                  {analytics?.pending_approvals ?? 0}
                </p>
              </Card>
            </div>

            {/* Bride vs Groom Ratio Bar */}
            <Card className="p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                <span className="text-maroon">
                  Ladkiwale (Bride): {brideCount} ({bridePct}%)
                </span>
                <span className="text-charcoal">
                  Ladkewale (Groom): {groomCount} ({100 - bridePct}%)
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  style={{ width: `${bridePct}%` }}
                  className="bg-maroon transition-all"
                />
                <div
                  style={{ width: `${100 - bridePct}%` }}
                  className="bg-gold transition-all"
                />
              </div>
            </Card>
          </section>

          {/* Printable Table Tent-Card QR Poster */}
          <Card className="overflow-hidden border-2 border-gold bg-white p-6 text-center">
            <div className="mx-auto max-w-sm space-y-3">
              <div className="flex items-center justify-center gap-2">
                <Badge variant="gold">
                  <Sparkles className="h-3 w-3" /> Table Tent-Card Poster
                </Badge>
                <Badge variant="neutral">
                  {PLAN_TIERS[activeEvent.plan_tier].label}
                </Badge>
              </div>
              <h2 className="font-serif text-2xl font-bold text-maroon-dark">
                {activeEvent.couple_names}
              </h2>
              <p className="text-xs italic text-maroon">
                &ldquo;Single? Scan to find your wedding plus-one before the
                Vidaai&rdquo;
              </p>
              <p className="text-xs text-stone-600">
                {activeEvent.venue_name}, {activeEvent.city}
                {activeEvent.geo_fence_radius_m
                  ? ` · ${activeEvent.geo_fence_radius_m}m venue radius`
                  : ""}
              </p>

              <div className="flex flex-wrap justify-center gap-1.5">
                {activeEvent.sub_events.map((se) => (
                  <span
                    key={se}
                    className="rounded-full bg-gold-light px-2.5 py-0.5 text-[11px] font-medium text-maroon-dark"
                  >
                    {se}
                  </span>
                ))}
              </div>

              <div
                ref={qrContainerRef}
                className="mx-auto inline-flex rounded-3xl border-2 border-gold/60 bg-ivory p-4 shadow-sm"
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
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  6-Digit Event PIN
                </p>
                <p className="font-mono text-2xl font-bold tracking-[0.28em] text-maroon">
                  {activeEvent.event_pin}
                </p>
                <p className="mt-1 truncate text-[11px] text-stone-500">
                  {joinUrl}
                </p>
              </div>

              <div className="no-print flex flex-wrap justify-center gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleDownloadTentCardPng}
                >
                  <Download className="h-4 w-4" />
                  Download Table Tent PNG
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadQrSvg}
                >
                  <Download className="h-4 w-4" />
                  SVG
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                >
                  <Printer className="h-4 w-4" />
                  Print Standee
                </Button>
                <Link href={`/join/${activeEvent.qr_slug}`}>
                  <Button type="button" size="sm">
                    <QrCode className="h-4 w-4" />
                    Guest Check-In
                  </Button>
                </Link>
              </div>
            </div>
          </Card>

          {/* Host Approval Mode & Moderation Queue */}
          <Card className="no-print space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-maroon" />
                <div>
                  <h3 className="font-serif text-base font-bold text-charcoal">
                    Host Approval Mode
                  </h3>
                  <p className="text-xs text-stone-500">
                    Hold unverified guests in a moderation queue before they
                    enter Discover.
                  </p>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                variant={activeEvent.require_approval ? "primary" : "outline"}
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    await toggleEventApprovalModeAction(
                      activeEvent.id,
                      !activeEvent.require_approval
                    );
                    await refresh();
                  });
                }}
              >
                {activeEvent.require_approval
                  ? "Approval Required: ON"
                  : "Auto-Approve: ON"}
              </Button>
            </div>

            <div className="space-y-2 border-t border-stone-200 pt-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
                <Users className="h-4 w-4 text-maroon" />
                Guest Access Queue ({queue.length})
              </div>

              {queue.map((guest) => (
                <div
                  key={guest.participant_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-ivory px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-charcoal">
                      {guest.full_name}{" "}
                      <span className="text-xs font-normal text-stone-500">
                        (••{guest.phone_last4})
                      </span>
                    </p>
                    <p className="text-xs text-stone-600">
                      {guest.side === "BRIDE" ? "Ladkiwale" : "Ladkewale"} &middot;{" "}
                      {guest.relation_tag}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant={
                        guest.status === "APPROVED"
                          ? "success"
                          : guest.status === "PENDING"
                          ? "gold"
                          : "neutral"
                      }
                    >
                      {guest.status}
                    </Badge>

                    {guest.status !== "APPROVED" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={isPending}
                        onClick={() => {
                          startTransition(async () => {
                            await moderateParticipantAction(
                              activeEvent.id,
                              guest.participant_id,
                              "APPROVED"
                            );
                            await refresh();
                          });
                        }}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                    )}

                    {guest.status !== "HIDDEN" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => {
                          startTransition(async () => {
                            await moderateParticipantAction(
                              activeEvent.id,
                              guest.participant_id,
                              "HIDDEN"
                            );
                            await refresh();
                          });
                        }}
                      >
                        Hide
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}
