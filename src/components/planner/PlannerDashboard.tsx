"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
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
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { APP_CONFIG } from "@/lib/config/app";
import type { EventAnalytics, PendingParticipantCard, WeddingEvent } from "@/lib/types/domain";

const SUB_EVENT_OPTIONS = [
  "Mehendi",
  "Haldi",
  "Sangeet",
  "Wedding",
  "Reception",
];

export function PlannerDashboard({
  initialData,
}: {
  initialData: {
    authenticated: boolean;
    organizationName: string;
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
  const [origin, setOrigin] = useState(APP_CONFIG.appUrl);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Create Event Form
  const [coupleNames, setCoupleNames] = useState("Vikram & Diya's Jaipur Wedding");
  const [venueName, setVenueName] = useState("Rambagh Palace");
  const [city, setCity] = useState("Jaipur");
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
    "Wedding",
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
            Create private wedding rooms, print venue QR standees, manage host
            approval queues, and view anonymized real-time engagement.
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

  const handleDownloadQrPng = () => {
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
      canvas.width = 720;
      canvas.height = 720;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#FAF8F5";
        ctx.fillRect(0, 0, 720, 720);
        ctx.drawImage(img, 40, 40, 640, 640);
        const pngUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = pngUrl;
        link.download = `${activeEvent.qr_slug}-qr.png`;
        link.click();
      }
      URL.revokeObjectURL(svgUrl);
    };
    img.src = svgUrl;
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createEventAction({
        coupleNames,
        venueName,
        city,
        venueLat: venueLat ? Number(venueLat) : null,
        venueLng: venueLng ? Number(venueLng) : null,
        subEvents,
        startDate: new Date(`${startDateInput}T10:00:00Z`).toISOString(),
        expiresInDays,
        requireApproval,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSelectedEventId(res.event.id);
      setShowCreateForm(false);
      await refresh();
    });
  };

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-6">
      {/* Top Bar */}
      <header className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-maroon">
            {data.organizationName}
          </p>
          <h1 className="font-serif text-2xl font-bold text-charcoal">
            Planner Admin Dashboard
          </h1>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowCreateForm((v) => !v)}
          >
            <Plus className="h-4 w-4" />
            New Wedding
          </Button>
          <Link href="/">
            <Button type="button" variant="outline" size="sm">
              Guest Entry
            </Button>
          </Link>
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
              Create Wedding Space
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

          <form onSubmit={handleCreateEvent} className="space-y-3">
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
                  Venue Lat
                </label>
                <Input
                  value={venueLat}
                  onChange={(e) => setVenueLat(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">
                  Venue Lng
                </label>
                <Input
                  value={venueLng}
                  onChange={(e) => setVenueLng(e.target.value)}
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

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600">
                Wedding Functions Included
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
                            ? prev.filter((x) => x !== item)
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
              {isPending ? "Generating QR & PIN..." : "Create Wedding Workspace"}
            </Button>
          </form>
        </Card>
      )}

      {activeEvent && (
        <div className="space-y-5">
          {/* Anonymized Real-Time Analytics */}
          <section className="no-print space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-bold text-charcoal">
                Real-Time Anonymized Analytics
              </h2>
              <Badge variant="neutral">
                <Lock className="h-3 w-3" /> Zero Private Chat Access
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card className="p-3.5">
                <p className="text-[11px] font-semibold uppercase text-stone-500">
                  Guests Joined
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
          </section>

          {/* Printable Venue QR Code Card */}
          <Card className="overflow-hidden border-2 border-gold bg-white p-6 text-center">
            <div className="mx-auto max-w-sm space-y-3">
              <Badge variant="gold" className="mx-auto">
                <Sparkles className="h-3 w-3" /> Venue Welcome Standee
              </Badge>
              <h2 className="font-serif text-2xl font-bold text-maroon-dark">
                {activeEvent.couple_names}
              </h2>
              <p className="text-xs text-stone-600">
                {activeEvent.venue_name}, {activeEvent.city}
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
                  onClick={handleDownloadQrPng}
                >
                  <Download className="h-4 w-4" />
                  Download PNG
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
                    Test Guest Check-In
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
                    When enabled, new guests wait in queue until you approve
                    them.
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
