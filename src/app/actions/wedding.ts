"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/db/supabase";
import { createSupabaseActionClient } from "@/lib/db/supabase-server";
import {
  clearCurrentSession,
  getCurrentSession,
  setCurrentSession,
} from "@/lib/session";
import type {
  ChatMessage,
  EventLiveCounters,
  MatchWithPartner,
  WeddingEvent,
  WeddingGuest,
} from "@/lib/types/domain";
import {
  adminLoginSchema,
  createEventSchema,
  joinEventSchema,
  sendGuestOtpSchema,
  sendMessageSchema,
  swipeGuestSchema,
  verifyGuestOtpSchema,
} from "@/lib/validation/schemas";

const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// ============================================================================
// HELPERS: SUPABASE ADMIN AUTH CHECK
// ============================================================================
async function requireWhitelistedAdmin() {
  const supabase = await createSupabaseActionClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: adminRow } = await supabase
    .from("admins")
    .select("id, user_id, email, full_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!adminRow) return null;
  return { supabase, user, admin: adminRow };
}

// ============================================================================
// ADMIN AUTHENTICATION (/admin/login -> /admin)
// ============================================================================
export async function loginAdminAction(input: unknown) {
  const parsed = adminLoginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid credentials",
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      ok: false as const,
      error:
        "Supabase Auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const supabase = await createSupabaseActionClient();
  if (!supabase) {
    return { ok: false as const, error: "Supabase client unavailable" };
  }

  const { data: authData, error: authErr } =
    await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

  if (authErr || !authData.user) {
    return {
      ok: false as const,
      error: authErr?.message ?? "Invalid email or password",
    };
  }

  const { data: adminRow } = await supabase
    .from("admins")
    .select("id, email, full_name")
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (!adminRow) {
    await supabase.auth.signOut();
    return {
      ok: false as const,
      error: "Access denied: account is not authorized as a Wedding Planner.",
    };
  }

  revalidatePath("/admin");
  return { ok: true as const, redirectTo: "/admin" };
}

export async function logoutAdminAction() {
  const supabase = await createSupabaseActionClient();
  await supabase?.auth.signOut();
  await clearCurrentSession();
  return { ok: true as const };
}

// ============================================================================
// EVENT PIN VALIDATION (QR ?pin=XXXXXX or manual 6-digit PIN)
// ============================================================================
export async function validateEventPin(pin: string) {
  const trimmed = pin.trim();
  if (!/^\d{6}$/.test(trimmed)) {
    return { ok: false as const, error: "Enter a valid 6-digit Event PIN." };
  }

  if (!isSupabaseConfigured()) {
    return {
      ok: false as const,
      error: "Supabase is not configured. Add environment credentials to validate events.",
    };
  }

  const supabase = await createSupabaseActionClient();
  if (!supabase) {
    return { ok: false as const, error: "Database unavailable." };
  }

  const { data, error } = await supabase.rpc("lookup_event_by_pin", {
    p_pin: trimmed,
  });

  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) {
    return {
      ok: false as const,
      error: "No active wedding found for this 6-digit PIN.",
    };
  }

  return {
    ok: true as const,
    event: row as Pick<
      WeddingEvent,
      "id" | "couple_names" | "venue" | "wedding_date" | "event_pin" | "expires_at"
    >,
  };
}

// ============================================================================
// GUEST PHONE OTP VERIFICATION (+91 DEFAULT)
// ============================================================================
export async function sendGuestOtp(input: unknown) {
  const parsed = sendGuestOtpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid phone or Event PIN",
    };
  }

  const pinCheck = await validateEventPin(parsed.data.eventPin);
  if (!pinCheck.ok) {
    return { ok: false as const, error: pinCheck.error };
  }

  const supabase = await createSupabaseActionClient();
  if (!supabase) {
    return { ok: false as const, error: "Supabase Auth is not configured." };
  }

  const { error } = await supabase.auth.signInWithOtp({
    phone: parsed.data.phone,
  });
  if (error) {
    return { ok: false as const, error: error.message };
  }

  return {
    ok: true as const,
    phone: parsed.data.phone,
    event: pinCheck.event,
  };
}

export async function verifyGuestOtp(input: unknown) {
  const parsed = verifyGuestOtpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid OTP details",
    };
  }

  const pinCheck = await validateEventPin(parsed.data.eventPin);
  if (!pinCheck.ok) {
    return { ok: false as const, error: pinCheck.error };
  }

  const supabase = await createSupabaseActionClient();
  if (!supabase) {
    return { ok: false as const, error: "Supabase Auth is not configured." };
  }

  const { data, error } = await supabase.auth.verifyOtp({
    phone: parsed.data.phone,
    token: parsed.data.otpCode,
    type: "sms",
  });

  if (error || !data.user) {
    return {
      ok: false as const,
      error: error?.message ?? "Invalid or expired SMS OTP code.",
    };
  }

  // Check if guest already created a profile for this event
  const { data: existingGuest } = await supabase
    .from("guests")
    .select("id")
    .eq("event_id", pinCheck.event.id)
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (existingGuest) {
    await setCurrentSession({
      role: "guest",
      userId: data.user.id,
      guestId: existingGuest.id,
      eventId: pinCheck.event.id,
      phoneNumber: parsed.data.phone,
    });
  } else {
    await setCurrentSession({
      role: "otp_verified",
      userId: data.user.id,
      phoneNumber: parsed.data.phone,
      eventPin: parsed.data.eventPin,
    });
  }

  revalidatePath("/app");
  return {
    ok: true as const,
    event: pinCheck.event,
    phone: parsed.data.phone,
    redirectTo: "/app",
  };
}

// ============================================================================
// MULTI-PHOTO UPLOAD (1 to 3 photos -> Supabase Storage `guest-photos`)
// ============================================================================
export async function uploadGuestPhotos(formData: FormData) {
  const supabase = await createSupabaseActionClient();
  if (!supabase) {
    return { ok: false as const, error: "Supabase Storage is not configured." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false as const, error: "Verify your phone number first." };
  }

  const files = formData
    .getAll("photos")
    .filter((item): item is File => item instanceof File && item.size > 0);

  if (files.length < 1 || files.length > 3) {
    return {
      ok: false as const,
      error: "Upload between 1 and 3 photos.",
    };
  }

  for (const file of files) {
    if (!ALLOWED_IMAGE_MIME.has(file.type)) {
      return {
        ok: false as const,
        error: "Only JPEG, PNG, and WebP images are supported.",
      };
    }
    if (file.size > MAX_PHOTO_BYTES) {
      return {
        ok: false as const,
        error: "Each photo must be 5MB or smaller.",
      };
    }
  }

  const uploadedUrls: string[] = [];
  for (const file of files) {
    const ext =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
        ? "webp"
        : "jpg";
    const filePath = `${user.id}/${randomUUID()}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from("guest-photos")
      .upload(filePath, file, { contentType: file.type, upsert: false });

    if (uploadErr) {
      return { ok: false as const, error: uploadErr.message };
    }

    const { data: pub } = supabase.storage
      .from("guest-photos")
      .getPublicUrl(filePath);
    uploadedUrls.push(pub.publicUrl);
  }

  return { ok: true as const, photoUrls: uploadedUrls };
}

// ============================================================================
// ADMIN EVENT CREATION
// ============================================================================
export async function createEvent(input: unknown) {
  const auth = await requireWhitelistedAdmin();
  if (!auth) {
    return { ok: false as const, error: "Unauthorized: admin login required." };
  }

  const parsed = createEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid event details",
    };
  }

  // Generate unique 6-digit event_pin
  const adminClient = createSupabaseAdminClient() ?? auth.supabase;
  let eventPin = String(Math.floor(100000 + Math.random() * 900000));
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: dup } = await adminClient
      .from("events")
      .select("id")
      .eq("event_pin", eventPin)
      .maybeSingle();
    if (!dup) break;
    eventPin = String(Math.floor(100000 + Math.random() * 900000));
  }

  const { data: created, error } = await auth.supabase
    .from("events")
    .insert({
      created_by: auth.admin.id,
      couple_names: parsed.data.coupleNames,
      venue: parsed.data.venue,
      wedding_date: parsed.data.weddingDate,
      event_pin: eventPin,
      expires_at: new Date(`${parsed.data.expiresAt}T23:59:59Z`).toISOString(),
    })
    .select("*")
    .single();

  if (error || !created) {
    return {
      ok: false as const,
      error: error?.message ?? "Failed to create event",
    };
  }

  revalidatePath("/admin");
  return { ok: true as const, event: created as WeddingEvent };
}

// ============================================================================
// GUEST PROFILE CREATION, SWIPING & MESSAGING
// ============================================================================
export async function joinEvent(input: unknown) {
  const supabase = await createSupabaseActionClient();
  if (!supabase) {
    return { ok: false as const, error: "Supabase is not configured." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const session = await getCurrentSession();

  if (!user || !session || (session.role !== "otp_verified" && session.role !== "guest")) {
    return {
      ok: false as const,
      error: "Please verify your phone number via OTP first.",
    };
  }

  const parsed = joinEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid profile details",
    };
  }

  const pinCheck = await validateEventPin(parsed.data.eventPin);
  if (!pinCheck.ok) {
    return { ok: false as const, error: pinCheck.error };
  }

  const { data: guestRow, error } = await supabase
    .from("guests")
    .upsert(
      {
        user_id: user.id,
        event_id: pinCheck.event.id,
        phone_number: session.phoneNumber,
        full_name: parsed.data.fullName,
        age: parsed.data.age,
        profession: parsed.data.profession,
        side: parsed.data.side,
        relation_tag: parsed.data.relationTag,
        prompt_answer: parsed.data.promptAnswer,
        instagram_handle: parsed.data.instagramHandle || null,
        photo_urls: parsed.data.photoUrls,
      },
      { onConflict: "event_id,user_id" }
    )
    .select("*")
    .single();

  if (error || !guestRow) {
    return {
      ok: false as const,
      error: error?.message ?? "Failed to save guest profile",
    };
  }

  await setCurrentSession({
    role: "guest",
    userId: user.id,
    guestId: guestRow.id,
    eventId: pinCheck.event.id,
    phoneNumber: session.phoneNumber,
  });

  revalidatePath("/app");
  revalidatePath("/admin");
  return {
    ok: true as const,
    event: pinCheck.event,
    guest: guestRow as WeddingGuest,
  };
}

export async function swipeGuest(input: unknown) {
  const supabase = await createSupabaseActionClient();
  const session = await getCurrentSession();
  if (!supabase || !session || session.role !== "guest") {
    return { ok: false as const, error: "Please sign in to swipe." };
  }

  const parsed = swipeGuestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid swipe",
    };
  }

  const { data, error } = await supabase.rpc("swipe_guest", {
    p_event_id: parsed.data.eventId,
    p_swiped_id: parsed.data.swipedId,
    p_liked: parsed.data.liked,
  });

  if (error) {
    return { ok: false as const, error: error.message };
  }

  const row = Array.isArray(data) ? data[0] : data;
  let matchWithPartner: MatchWithPartner | null = null;

  if (row?.matched && row?.match_id) {
    const [{ data: matchRow }, { data: partnerRow }] = await Promise.all([
      supabase.from("matches").select("*").eq("id", row.match_id).single(),
      supabase.from("guests").select("*").eq("id", parsed.data.swipedId).single(),
    ]);
    if (matchRow && partnerRow) {
      matchWithPartner = {
        match_id: matchRow.id,
        event_id: matchRow.event_id,
        created_at: matchRow.created_at,
        partner: partnerRow as WeddingGuest,
        last_message: null,
      };
    }
  }

  revalidatePath("/app");
  revalidatePath("/admin");
  return {
    ok: true as const,
    matched: Boolean(row?.matched),
    match: matchWithPartner,
  };
}

export async function sendMessage(input: unknown) {
  const supabase = await createSupabaseActionClient();
  const session = await getCurrentSession();
  if (!supabase || !session || session.role !== "guest") {
    return { ok: false as const, error: "Unauthorized" };
  }

  const parsed = sendMessageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid message",
    };
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      match_id: parsed.data.matchId,
      sender_id: session.guestId,
      content: parsed.data.content,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      ok: false as const,
      error: error?.message ?? "Failed to send message",
    };
  }

  return { ok: true as const, message: data as ChatMessage };
}

export async function getMatchMessagesAction(matchId: string): Promise<{
  ok: boolean;
  messages: ChatMessage[];
  error?: string;
}> {
  const supabase = await createSupabaseActionClient();
  const session = await getCurrentSession();
  if (!supabase || !session || session.role !== "guest") {
    return { ok: false, messages: [], error: "Unauthorized" };
  }

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("match_id", matchId)
    .order("created_at", { ascending: true });

  if (error) {
    return { ok: false, messages: [], error: error.message };
  }

  return { ok: true, messages: (data ?? []) as ChatMessage[] };
}

// ============================================================================
// WORKSPACE LOADERS
// ============================================================================
export interface GuestAppState {
  phase: "pin_otp" | "profile_setup" | "active";
  verifiedPhone: string | null;
  verifiedPin: string | null;
  event: WeddingEvent | null;
  currentGuest: WeddingGuest | null;
  candidates: WeddingGuest[];
  matches: MatchWithPartner[];
}

export async function getGuestAppState(): Promise<GuestAppState> {
  const session = await getCurrentSession();
  if (!session || !isSupabaseConfigured()) {
    return {
      phase: "pin_otp",
      verifiedPhone: null,
      verifiedPin: null,
      event: null,
      currentGuest: null,
      candidates: [],
      matches: [],
    };
  }

  const supabase = await createSupabaseActionClient();
  if (!supabase) {
    return {
      phase: "pin_otp",
      verifiedPhone: null,
      verifiedPin: null,
      event: null,
      currentGuest: null,
      candidates: [],
      matches: [],
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      phase: "pin_otp",
      verifiedPhone: null,
      verifiedPin: null,
      event: null,
      currentGuest: null,
      candidates: [],
      matches: [],
    };
  }

  if (session.role === "otp_verified") {
    const pinCheck = await validateEventPin(session.eventPin);
    return {
      phase: "profile_setup",
      verifiedPhone: session.phoneNumber,
      verifiedPin: session.eventPin,
      event: pinCheck.ok ? (pinCheck.event as WeddingEvent) : null,
      currentGuest: null,
      candidates: [],
      matches: [],
    };
  }

  if (session.role !== "guest") {
    return {
      phase: "pin_otp",
      verifiedPhone: null,
      verifiedPin: null,
      event: null,
      currentGuest: null,
      candidates: [],
      matches: [],
    };
  }

  const [{ data: event }, { data: currentGuest }] = await Promise.all([
    supabase.from("events").select("*").eq("id", session.eventId).maybeSingle(),
    supabase
      .from("guests")
      .select("*")
      .eq("id", session.guestId)
      .eq("event_id", session.eventId)
      .maybeSingle(),
  ]);

  if (!event || !currentGuest) {
    return {
      phase: "pin_otp",
      verifiedPhone: null,
      verifiedPin: null,
      event: null,
      currentGuest: null,
      candidates: [],
      matches: [],
    };
  }

  const [{ data: allGuests }, { data: mySwipes }, { data: myMatches }] =
    await Promise.all([
      supabase
        .from("guests")
        .select("*")
        .eq("event_id", event.id)
        .neq("id", currentGuest.id),
      supabase
        .from("swipes")
        .select("swiped_id")
        .eq("event_id", event.id)
        .eq("swiper_id", currentGuest.id),
      supabase
        .from("matches")
        .select("*")
        .eq("event_id", event.id)
        .or(`guest_a_id.eq.${currentGuest.id},guest_b_id.eq.${currentGuest.id}`)
        .order("created_at", { ascending: false }),
    ]);

  const swipedSet = new Set((mySwipes ?? []).map((s) => s.swiped_id as string));
  const candidates = ((allGuests ?? []) as WeddingGuest[]).filter(
    (g) => !swipedSet.has(g.id)
  );

  const guestMap = new Map<string, WeddingGuest>(
    ((allGuests ?? []) as WeddingGuest[]).map((g) => [g.id, g])
  );

  const matches: MatchWithPartner[] = [];
  for (const m of myMatches ?? []) {
    const partnerId =
      m.guest_a_id === currentGuest.id ? m.guest_b_id : m.guest_a_id;
    const partner = guestMap.get(partnerId);
    if (!partner) continue;

    const { data: lastMsgRows } = await supabase
      .from("messages")
      .select("*")
      .eq("match_id", m.id)
      .order("created_at", { ascending: false })
      .limit(1);

    matches.push({
      match_id: m.id,
      event_id: m.event_id,
      created_at: m.created_at,
      partner,
      last_message: (lastMsgRows?.[0] as ChatMessage | undefined) ?? null,
    });
  }

  return {
    phase: "active",
    verifiedPhone: currentGuest.phone_number,
    verifiedPin: event.event_pin,
    event: event as WeddingEvent,
    currentGuest: currentGuest as WeddingGuest,
    candidates,
    matches,
  };
}

export interface AdminDashboardState {
  adminName: string;
  adminEmail: string;
  events: WeddingEvent[];
  countersByEvent: Record<string, EventLiveCounters>;
}

export async function getAdminDashboardState(): Promise<AdminDashboardState | null> {
  const auth = await requireWhitelistedAdmin();
  if (!auth) return null;

  const { data: events } = await auth.supabase
    .from("events")
    .select("*")
    .eq("created_by", auth.admin.id)
    .order("created_at", { ascending: false });

  const eventList = (events ?? []) as WeddingEvent[];
  const countersByEvent: Record<string, EventLiveCounters> = {};

  for (const ev of eventList) {
    const { data: cData } = await auth.supabase.rpc("get_event_counters", {
      p_event_id: ev.id,
    });
    const row = Array.isArray(cData) ? cData[0] : cData;
    countersByEvent[ev.id] = {
      total_guests_joined: Number(row?.total_guests_joined ?? 0),
      active_singles: Number(row?.active_singles ?? 0),
      matches_made: Number(row?.matches_made ?? 0),
    };
  }

  return {
    adminName: auth.admin.full_name,
    adminEmail: auth.admin.email,
    events: eventList,
    countersByEvent,
  };
}

export async function logoutGuestAction() {
  const supabase = await createSupabaseActionClient();
  await supabase?.auth.signOut();
  await clearCurrentSession();
  return { ok: true as const };
}
