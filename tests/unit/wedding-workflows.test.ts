import { beforeEach, describe, expect, it } from "vitest";
import {
  createEventInStore,
  getDiscoverGuestsForEvent,
  getEventCountersFromStore,
  getMatchesForGuest,
  getMessagesForMatch,
  joinEventInStore,
  resetStoreForTests,
  sendMessageInStore,
  swipeGuestInStore,
} from "@/lib/db/store";
import { DEMO_CREDENTIALS, DEMO_EVENT_ID, DEMO_GUEST_ID } from "@/lib/seed";
import { parseSessionToken, serializeSession } from "@/lib/session";

describe("ShaadiSpark Minimal MVP — Core Workflows", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("seeds Rohan & Ananya wedding with 8 Indian guests and 1 starter match", () => {
    const counters = getEventCountersFromStore(DEMO_EVENT_ID);
    expect(counters.total_guests_joined).toBe(8);
    expect(counters.active_singles).toBe(8);
    expect(counters.matches_made).toBe(1);

    const feed = getDiscoverGuestsForEvent(DEMO_EVENT_ID, DEMO_GUEST_ID);
    // 8 total - Kabir(1) - pre-matched Ishita(1) = 6 unswiped guests
    expect(feed).toHaveLength(6);
  });

  it("creates an event with 6-digit PIN and allows guest onboarding", () => {
    const ev = createEventInStore({
      coupleNames: "Aarav & Kiara",
      venue: "Rambagh Palace, Jaipur",
      weddingDate: "2026-12-20",
      expiresAt: "2026-12-27",
    });
    expect(ev.event_pin).toMatch(/^\d{6}$/);

    const joined = joinEventInStore({
      eventPin: ev.event_pin,
      fullName: "Neha Bhatia",
      age: 26,
      profession: "Product Marketer",
      side: "BRIDE",
      relationTag: "Bride's College Friend",
      promptAnswer: "Paneer Tikka Counter",
      instagramHandle: "neha.b",
    });
    expect(joined.event.id).toBe(ev.id);
    expect(joined.guest.event_id).toBe(ev.id);

    // Cross-event isolation: Neha only sees guests in Aarav & Kiara's wedding
    expect(getDiscoverGuestsForEvent(ev.id, joined.guest.id)).toHaveLength(0);

    // Wrong PIN fails
    expect(() =>
      joinEventInStore({
        eventPin: "000000",
        fullName: "Crasher",
        age: 25,
        profession: "Unknown",
        side: "GROOM",
        relationTag: "Friend",
        promptAnswer: "Bar",
      })
    ).toThrow("No active wedding found");
  });

  it("triggers a mutual Wedding Match once, reveals Instagram, and supports chat", () => {
    const meeraId = "30000000-0000-4000-8000-000000000002";
    const zoyaId = "30000000-0000-4000-8000-000000000008";

    // One-way like -> no match
    const oneWay = swipeGuestInStore({
      eventId: DEMO_EVENT_ID,
      swiperId: DEMO_GUEST_ID,
      swipedId: zoyaId,
      liked: true,
    });
    expect(oneWay.matched).toBe(false);

    // Mutual like with Meera -> match!
    const mutual = swipeGuestInStore({
      eventId: DEMO_EVENT_ID,
      swiperId: DEMO_GUEST_ID,
      swipedId: meeraId,
      liked: true,
    });
    expect(mutual.matched).toBe(true);
    expect(mutual.match?.partner.instagram_handle).toBe("meera.spaces");

    // Duplicate swipe returns same match id
    const duplicate = swipeGuestInStore({
      eventId: DEMO_EVENT_ID,
      swiperId: DEMO_GUEST_ID,
      swipedId: meeraId,
      liked: true,
    });
    expect(duplicate.match?.match_id).toBe(mutual.match?.match_id);

    const matchId = mutual.match!.match_id;
    sendMessageInStore(matchId, DEMO_GUEST_ID, "See you near the Paneer Tikka counter!");
    expect(getMessagesForMatch(matchId, meeraId)).toHaveLength(1);
    expect(() => getMessagesForMatch(matchId, zoyaId)).toThrow("Forbidden");

    const kabirMatches = getMatchesForGuest(DEMO_EVENT_ID, DEMO_GUEST_ID);
    expect(kabirMatches).toHaveLength(2);
  });

  it("signs and verifies guest session tokens", () => {
    const token = serializeSession({
      guestId: DEMO_GUEST_ID,
      eventId: DEMO_EVENT_ID,
      role: "guest",
      exp: Date.now() + 60_000,
    });
    expect(parseSessionToken(token)?.guestId).toBe(DEMO_GUEST_ID);
    expect(parseSessionToken(`${token}x`)).toBeNull();
    expect(DEMO_CREDENTIALS.eventPin).toBe("241208");
  });
});
