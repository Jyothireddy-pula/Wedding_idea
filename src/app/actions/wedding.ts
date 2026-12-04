"use server";

import { revalidatePath } from "next/cache";
import {
  createEventInStore,
  findEventById,
  findEventByPin,
  getDiscoverGuestsForEvent,
  getEventCountersFromStore,
  getMatchesForGuest,
  getMessagesForMatch,
  getStore,
  joinEventInStore,
  sendMessageInStore,
  swipeGuestInStore,
} from "@/lib/db/store";
import { DEMO_EVENT_ID, DEMO_GUEST_ID } from "@/lib/seed";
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
  createEventSchema,
  joinEventSchema,
  sendMessageSchema,
  swipeGuestSchema,
} from "@/lib/validation/schemas";

export async function lookupEventByPinAction(pin: string) {
  const ev = findEventByPin(pin);
  if (!ev) {
    return { ok: false as const, error: "Invalid 6-digit Event PIN." };
  }
  return { ok: true as const, event: ev };
}

export async function enterDemoGuestAction() {
  await setCurrentSession({
    guestId: DEMO_GUEST_ID,
    eventId: DEMO_EVENT_ID,
    role: "guest",
  });
  revalidatePath("/app");
  return { ok: true as const, redirectTo: "/app" };
}

export async function createEvent(input: unknown) {
  const parsed = createEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid event details",
    };
  }
  const event = createEventInStore(parsed.data);
  revalidatePath("/admin");
  return { ok: true as const, event };
}

export async function joinEvent(input: unknown) {
  const parsed = joinEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid profile details",
    };
  }

  try {
    const { event, guest } = joinEventInStore(parsed.data);
    await setCurrentSession({
      guestId: guest.id,
      eventId: event.id,
      role: "guest",
    });
    revalidatePath("/app");
    revalidatePath("/admin");
    return { ok: true as const, event, guest };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Could not join wedding",
    };
  }
}

export async function swipeGuest(input: unknown) {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest") {
    return { ok: false as const, error: "Please join an event first" };
  }

  const parsed = swipeGuestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid swipe",
    };
  }

  try {
    const res = swipeGuestInStore({
      eventId: parsed.data.eventId,
      swiperId: session.guestId,
      swipedId: parsed.data.swipedId,
      liked: parsed.data.liked,
    });
    revalidatePath("/app");
    revalidatePath("/admin");
    return { ok: true as const, ...res };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Swipe failed",
    };
  }
}

export async function sendMessage(input: unknown) {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest") {
    return { ok: false as const, error: "Unauthorized" };
  }

  const parsed = sendMessageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid message",
    };
  }

  try {
    const message = sendMessageInStore(
      parsed.data.matchId,
      session.guestId,
      parsed.data.content
    );
    return { ok: true as const, message };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Send failed",
    };
  }
}

export async function getMatchMessagesAction(matchId: string): Promise<{
  ok: boolean;
  messages: ChatMessage[];
  error?: string;
}> {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest") {
    return { ok: false, messages: [], error: "Unauthorized" };
  }
  try {
    const messages = getMessagesForMatch(matchId, session.guestId);
    return { ok: true, messages };
  } catch (err) {
    return {
      ok: false,
      messages: [],
      error: err instanceof Error ? err.message : "Failed to load messages",
    };
  }
}

export interface GuestAppState {
  authenticated: boolean;
  event: WeddingEvent | null;
  currentGuest: WeddingGuest | null;
  candidates: WeddingGuest[];
  matches: MatchWithPartner[];
}

export async function getGuestAppState(): Promise<GuestAppState> {
  const session = await getCurrentSession();
  if (!session || session.role !== "guest") {
    return {
      authenticated: false,
      event: null,
      currentGuest: null,
      candidates: [],
      matches: [],
    };
  }

  const store = getStore();
  const event = findEventById(session.eventId);
  const currentGuest =
    store.guests.find(
      (g) => g.id === session.guestId && g.event_id === session.eventId
    ) ?? null;

  if (!event || !currentGuest) {
    return {
      authenticated: false,
      event: null,
      currentGuest: null,
      candidates: [],
      matches: [],
    };
  }

  return {
    authenticated: true,
    event,
    currentGuest,
    candidates: getDiscoverGuestsForEvent(event.id, currentGuest.id),
    matches: getMatchesForGuest(event.id, currentGuest.id),
  };
}

export interface AdminDashboardState {
  events: WeddingEvent[];
  countersByEvent: Record<string, EventLiveCounters>;
}

export async function getAdminDashboardState(): Promise<AdminDashboardState> {
  const store = getStore();
  const countersByEvent: Record<string, EventLiveCounters> = {};
  for (const ev of store.events) {
    countersByEvent[ev.id] = getEventCountersFromStore(ev.id);
  }
  return {
    events: store.events,
    countersByEvent,
  };
}

export async function logoutGuestAction() {
  await clearCurrentSession();
  return { ok: true as const };
}
