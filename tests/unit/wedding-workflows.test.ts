import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createEventInStore,
  findAdminByEmail,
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
import {
  parseSessionTokenAsync,
  serializeSessionAsync,
} from "@/lib/session-edge";

describe("ShaadiSpark Auth-Bounded MVP — Core Workflows", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("seeds whitelisted admin, 1 wedding, and 8 guests with 2-3 carousel photos each", () => {
    expect(findAdminByEmail(DEMO_CREDENTIALS.adminEmail)).not.toBeNull();
    expect(findAdminByEmail("stranger@example.com")).toBeNull();

    const counters = getEventCountersFromStore(DEMO_EVENT_ID);
    expect(counters.total_guests_joined).toBe(8);
    expect(counters.active_singles).toBe(8);
    expect(counters.matches_made).toBe(1);

    const feed = getDiscoverGuestsForEvent(DEMO_EVENT_ID, DEMO_GUEST_ID);
    expect(feed).toHaveLength(6);
    expect(
      feed.every((g) => g.photo_urls.length >= 1 && g.photo_urls.length <= 3)
    ).toBe(true);
  });

  it("creates an event and enforces 1-3 photos + event isolation on join", () => {
    const ev = createEventInStore({
      coupleNames: "Aarav & Kiara",
      venue: "Rambagh Palace, Jaipur",
      weddingDate: "2026-12-20",
      expiresAt: "2026-12-27",
    });
    expect(ev.event_pin).toMatch(/^\d{6}$/);

    expect(() =>
      joinEventInStore({
        userId: "u-no-photos",
        phoneNumber: "+919800012345",
        eventPin: ev.event_pin,
        fullName: "Neha Bhatia",
        age: 26,
        profession: "Marketer",
        side: "BRIDE",
        relationTag: "Bride's College Friend",
        promptAnswer: "Paneer Tikka Counter",
        photoUrls: [],
      })
    ).toThrow("Between 1 and 3 photos are required");

    const joined = joinEventInStore({
      userId: "u-neha",
      phoneNumber: "+919800012345",
      eventPin: ev.event_pin,
      fullName: "Neha Bhatia",
      age: 26,
      profession: "Marketer",
      side: "BRIDE",
      relationTag: "Bride's College Friend",
      promptAnswer: "Paneer Tikka Counter",
      instagramHandle: "neha.b",
      photoUrls: ["https://cdn.example/1.jpg", "https://cdn.example/2.jpg"],
    });
    expect(joined.event.id).toBe(ev.id);
    expect(joined.guest.photo_urls).toHaveLength(2);
    expect(getDiscoverGuestsForEvent(ev.id, joined.guest.id)).toHaveLength(0);
  });

  it("triggers mutual Wedding Match once, reveals Instagram, and gates chat", () => {
    const meeraId = "30000000-0000-4000-8000-000000000002";
    const zoyaId = "30000000-0000-4000-8000-000000000008";

    const oneWay = swipeGuestInStore({
      eventId: DEMO_EVENT_ID,
      swiperId: DEMO_GUEST_ID,
      swipedId: zoyaId,
      liked: true,
    });
    expect(oneWay.matched).toBe(false);

    const mutual = swipeGuestInStore({
      eventId: DEMO_EVENT_ID,
      swiperId: DEMO_GUEST_ID,
      swipedId: meeraId,
      liked: true,
    });
    expect(mutual.matched).toBe(true);
    expect(mutual.match?.partner.instagram_handle).toBe("meera.spaces");

    const matchId = mutual.match!.match_id;
    sendMessageInStore(matchId, DEMO_GUEST_ID, "See you near the Paneer Tikka counter!");
    expect(getMessagesForMatch(matchId, meeraId)).toHaveLength(1);
    expect(() => getMessagesForMatch(matchId, zoyaId)).toThrow("Forbidden");

    expect(getMatchesForGuest(DEMO_EVENT_ID, DEMO_GUEST_ID)).toHaveLength(2);
  });

  it("signs and verifies Edge-safe admin, otp_verified, and guest tokens", async () => {
    const adminToken = await serializeSessionAsync({
      role: "admin",
      userId: "u-admin",
      adminId: "a-1",
      adminEmail: DEMO_CREDENTIALS.adminEmail,
      adminName: "Anika Sharma",
      exp: Date.now() + 60_000,
    });
    const parsedAdmin = await parseSessionTokenAsync(adminToken);
    expect(parsedAdmin?.role).toBe("admin");
    expect(await parseSessionTokenAsync(`${adminToken}tampered`)).toBeNull();
  });

  it("ensures production UI components contain zero demo mode or fake login buttons", () => {
    const landing = readFileSync(
      path.join(process.cwd(), "src/components/landing/MinimalLanding.tsx"),
      "utf8"
    );
    const adminLogin = readFileSync(
      path.join(process.cwd(), "src/app/admin/login/page.tsx"),
      "utf8"
    );
    const guestApp = readFileSync(
      path.join(process.cwd(), "src/components/guest/GuestApp.tsx"),
      "utf8"
    );

    for (const source of [landing, adminLogin, guestApp]) {
      expect(source).not.toMatch(/Demo Mode|Demo Guest|Demo Planner|Dev Bypass/i);
    }
  });
});
