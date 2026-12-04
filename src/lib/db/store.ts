import { randomUUID } from "node:crypto";
import { normalizePhoneE164 } from "@/lib/security/phone";
import { createSeedDataset, DEMO_ADMIN_ID, type SeedDataset } from "@/lib/seed";
import type {
  AdminAccount,
  ChatMessage,
  EventLiveCounters,
  MatchRecord,
  MatchWithPartner,
  WeddingEvent,
  WeddingGuest,
  WeddingSide,
} from "@/lib/types/domain";

declare global {
  // eslint-disable-next-line no-var
  var __shaadisparkMvpStore: SeedDataset | undefined;
}

export function getStore(): SeedDataset {
  if (!globalThis.__shaadisparkMvpStore) {
    globalThis.__shaadisparkMvpStore = createSeedDataset();
  }
  return globalThis.__shaadisparkMvpStore;
}

export function resetStoreForTests(): SeedDataset {
  globalThis.__shaadisparkMvpStore = createSeedDataset();
  return globalThis.__shaadisparkMvpStore;
}

export function findAdminByEmail(email: string): AdminAccount | null {
  const store = getStore();
  return (
    store.admins.find(
      (a) => a.email.toLowerCase() === email.trim().toLowerCase()
    ) ?? null
  );
}

export function findEventByPin(pin: string): WeddingEvent | null {
  const store = getStore();
  return store.events.find((e) => e.event_pin === pin.trim()) ?? null;
}

export function findEventById(eventId: string): WeddingEvent | null {
  const store = getStore();
  return store.events.find((e) => e.id === eventId) ?? null;
}

export function createEventInStore(input: {
  adminId?: string;
  coupleNames: string;
  venue: string;
  weddingDate: string;
  expiresAt: string;
}): WeddingEvent {
  const store = getStore();
  let event_pin = String(Math.floor(100000 + Math.random() * 900000));
  while (store.events.some((e) => e.event_pin === event_pin)) {
    event_pin = String(Math.floor(100000 + Math.random() * 900000));
  }

  const ev: WeddingEvent = {
    id: randomUUID(),
    created_by: input.adminId ?? DEMO_ADMIN_ID,
    couple_names: input.coupleNames,
    venue: input.venue,
    wedding_date: input.weddingDate,
    event_pin,
    expires_at: new Date(`${input.expiresAt}T23:59:59Z`).toISOString(),
    created_at: new Date().toISOString(),
  };
  store.events.unshift(ev);
  return ev;
}

export function joinEventInStore(input: {
  userId: string;
  phoneNumber: string;
  eventPin: string;
  fullName: string;
  age: number;
  profession: string;
  side: WeddingSide;
  relationTag: string;
  promptAnswer: string;
  instagramHandle?: string;
  photoUrls: string[];
}): { event: WeddingEvent; guest: WeddingGuest } {
  const store = getStore();
  const event = findEventByPin(input.eventPin);
  if (!event) {
    throw new Error("No active wedding found with that 6-digit PIN");
  }
  if (new Date(event.expires_at).getTime() <= Date.now()) {
    throw new Error("This wedding room has closed");
  }
  if (input.photoUrls.length < 1 || input.photoUrls.length > 3) {
    throw new Error("Between 1 and 3 photos are required");
  }

  const normalizedPhone = normalizePhoneE164(input.phoneNumber);
  let guest = store.guests.find(
    (g) => g.event_id === event.id && g.phone_number === normalizedPhone
  );

  if (guest) {
    guest.full_name = input.fullName;
    guest.age = input.age;
    guest.profession = input.profession;
    guest.side = input.side;
    guest.relation_tag = input.relationTag;
    guest.prompt_answer = input.promptAnswer;
    guest.instagram_handle = input.instagramHandle || null;
    guest.photo_urls = input.photoUrls.slice(0, 3);
  } else {
    guest = {
      id: randomUUID(),
      user_id: input.userId,
      event_id: event.id,
      phone_number: normalizedPhone,
      full_name: input.fullName,
      age: input.age,
      profession: input.profession,
      side: input.side,
      relation_tag: input.relationTag,
      prompt_answer: input.promptAnswer,
      instagram_handle: input.instagramHandle || null,
      photo_urls: input.photoUrls.slice(0, 3),
      created_at: new Date().toISOString(),
    };
    store.guests.push(guest);
  }

  return { event, guest };
}

export function getDiscoverGuestsForEvent(
  eventId: string,
  viewerGuestId: string
): WeddingGuest[] {
  const store = getStore();
  const viewer = store.guests.find(
    (g) => g.id === viewerGuestId && g.event_id === eventId
  );
  if (!viewer) return [];

  const swipedIds = new Set(
    store.swipes
      .filter((s) => s.event_id === eventId && s.swiper_id === viewerGuestId)
      .map((s) => s.swiped_id)
  );

  return store.guests.filter(
    (g) =>
      g.event_id === eventId &&
      g.id !== viewerGuestId &&
      !swipedIds.has(g.id)
  );
}

export function swipeGuestInStore(input: {
  eventId: string;
  swiperId: string;
  swipedId: string;
  liked: boolean;
}): { matched: boolean; match: MatchWithPartner | null } {
  const store = getStore();
  if (input.swiperId === input.swipedId) {
    throw new Error("Cannot swipe yourself");
  }

  const swiper = store.guests.find(
    (g) => g.id === input.swiperId && g.event_id === input.eventId
  );
  const swiped = store.guests.find(
    (g) => g.id === input.swipedId && g.event_id === input.eventId
  );
  if (!swiper || !swiped) {
    throw new Error("Both guests must belong to this wedding event");
  }

  const existing = store.swipes.find(
    (s) =>
      s.event_id === input.eventId &&
      s.swiper_id === input.swiperId &&
      s.swiped_id === input.swipedId
  );
  if (existing) {
    existing.liked = input.liked;
  } else {
    store.swipes.push({
      id: randomUUID(),
      event_id: input.eventId,
      swiper_id: input.swiperId,
      swiped_id: input.swipedId,
      liked: input.liked,
      created_at: new Date().toISOString(),
    });
  }

  if (!input.liked) {
    return { matched: false, match: null };
  }

  const reciprocal = store.swipes.find(
    (s) =>
      s.event_id === input.eventId &&
      s.swiper_id === input.swipedId &&
      s.swiped_id === input.swiperId &&
      s.liked
  );
  if (!reciprocal) {
    return { matched: false, match: null };
  }

  const [guestA, guestB] =
    input.swiperId < input.swipedId
      ? [input.swiperId, input.swipedId]
      : [input.swipedId, input.swiperId];

  let matchRecord: MatchRecord | undefined = store.matches.find(
    (m) =>
      m.event_id === input.eventId &&
      m.guest_a_id === guestA &&
      m.guest_b_id === guestB
  );

  if (!matchRecord) {
    matchRecord = {
      id: randomUUID(),
      event_id: input.eventId,
      guest_a_id: guestA,
      guest_b_id: guestB,
      created_at: new Date().toISOString(),
    };
    store.matches.push(matchRecord);
  }

  const hydrated = hydrateMatchForGuest(matchRecord, input.swiperId);
  return { matched: true, match: hydrated };
}

export function hydrateMatchForGuest(
  match: MatchRecord,
  viewerGuestId: string
): MatchWithPartner | null {
  const store = getStore();
  const isA = match.guest_a_id === viewerGuestId;
  const isB = match.guest_b_id === viewerGuestId;
  if (!isA && !isB) return null;

  const partnerId = isA ? match.guest_b_id : match.guest_a_id;
  const partner = store.guests.find((g) => g.id === partnerId);
  if (!partner) return null;

  const msgs = store.messages
    .filter((m) => m.match_id === match.id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  return {
    match_id: match.id,
    event_id: match.event_id,
    created_at: match.created_at,
    partner,
    last_message: msgs[msgs.length - 1] ?? null,
  };
}

export function getMatchesForGuest(
  eventId: string,
  viewerGuestId: string
): MatchWithPartner[] {
  const store = getStore();
  return store.matches
    .filter(
      (m) =>
        m.event_id === eventId &&
        (m.guest_a_id === viewerGuestId || m.guest_b_id === viewerGuestId)
    )
    .map((m) => hydrateMatchForGuest(m, viewerGuestId))
    .filter((m): m is MatchWithPartner => m !== null)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getMessagesForMatch(
  matchId: string,
  viewerGuestId: string
): ChatMessage[] {
  const store = getStore();
  const match = store.matches.find((m) => m.id === matchId);
  if (
    !match ||
    (match.guest_a_id !== viewerGuestId && match.guest_b_id !== viewerGuestId)
  ) {
    throw new Error("Forbidden");
  }
  return store.messages
    .filter((m) => m.match_id === matchId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function sendMessageInStore(
  matchId: string,
  senderId: string,
  content: string
): ChatMessage {
  const store = getStore();
  const match = store.matches.find((m) => m.id === matchId);
  if (
    !match ||
    (match.guest_a_id !== senderId && match.guest_b_id !== senderId)
  ) {
    throw new Error("You are not a participant of this match");
  }
  const msg: ChatMessage = {
    id: randomUUID(),
    match_id: matchId,
    sender_id: senderId,
    content: content.trim(),
    created_at: new Date().toISOString(),
  };
  store.messages.push(msg);
  return msg;
}

export function getEventCountersFromStore(eventId: string): EventLiveCounters {
  const store = getStore();
  const guestsCount = store.guests.filter((g) => g.event_id === eventId).length;
  const matchesCount = store.matches.filter(
    (m) => m.event_id === eventId
  ).length;
  return {
    total_guests_joined: guestsCount,
    active_singles: guestsCount,
    matches_made: matchesCount,
  };
}
