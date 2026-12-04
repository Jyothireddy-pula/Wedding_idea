import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createEventInStore,
  getDiscoveryFeedForUser,
  getEventAnalyticsFromStore,
  getMatchesForUser,
  getMessagesForMatch,
  joinOrUpsertGuestInStore,
  reportOrBlockUserInStore,
  resetStoreForTests,
  sendMessageInStore,
  submitSwipeInStore,
  toggleInstagramShareInStore,
  updateLiveOutfitInStore,
  updatePrivacyShieldInStore,
} from "@/lib/db/store";
import {
  DEMO_CREDENTIALS,
  DEMO_EVENT_ID,
  DEMO_GUEST_USER_ID,
} from "@/lib/seed";
import { parseSessionToken, serializeSession } from "@/lib/session";

describe("Wedding Matchmaking Platform — Full Workflows", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("seeds Rohan & Ananya's Udaipur Wedding with 10 guests, incognito examples, and live outfits", () => {
    const analytics = getEventAnalyticsFromStore(DEMO_EVENT_ID);
    expect(analytics.total_guests_joined).toBe(10);
    expect(analytics.bride_side_count).toBeGreaterThanOrEqual(4);
    expect(analytics.groom_side_count).toBeGreaterThanOrEqual(4);
    expect(analytics.matches_made).toBe(1);

    const feed = getDiscoveryFeedForUser(DEMO_EVENT_ID, DEMO_GUEST_USER_ID);
    expect(feed.length).toBe(7);
    expect(feed.some((c) => c.is_incognito)).toBe(true);
    expect(feed.every((c) => c.live_outfit_status.length > 0)).toBe(true);
    expect(feed.every((c) => c.attending_functions.length > 0)).toBe(true);
  });

  it("enforces PIN verification, Host Approval Mode, and updates live outfit status", () => {
    expect(() =>
      joinOrUpsertGuestInStore({
        qrSlug: DEMO_CREDENTIALS.qrSlug,
        eventPin: "000000",
        phone: "+919800012345",
        fullName: "Neha Bhatia",
        gender: "WOMAN",
        dob: "1998-02-14",
        city: "Delhi",
        profession: "Product Marketer",
        side: "BRIDE",
        relationTag: "Bride's College Friend",
        attendingFunctions: ["Sangeet"],
        liveOutfitStatus: "Wearing gold saree",
        isIncognito: false,
        icebreakerPrompt: "Find me near the...",
        icebreakerAnswer: "Chaat counter",
      })
    ).toThrow("Incorrect 6-digit event PIN");

    const ev = createEventInStore({
      coupleNames: "Aarav & Kiara's Udaipur Wedding",
      venueName: "Rambagh Palace",
      city: "Jaipur",
      planTier: "INTIMATE",
      geoFenceRadiusM: 300,
      subEvents: ["Mehendi", "Sangeet", "Pheras", "Reception"],
      startDate: new Date().toISOString(),
      expiresInDays: 7,
      requireApproval: true,
    });
    expect(ev.plan_tier).toBe("INTIMATE");

    const joined = joinOrUpsertGuestInStore({
      qrSlug: ev.qr_slug,
      eventPin: ev.event_pin,
      phone: "+919800012345",
      fullName: "Neha Bhatia",
      gender: "WOMAN",
      dob: "1998-02-14",
      city: "Delhi",
      profession: "Product Marketer",
      side: "BRIDE",
      relationTag: "Bride's College Friend",
      attendingFunctions: ["Sangeet", "Reception"],
      liveOutfitStatus: "Wearing crimson lehenga • Near Open Bar",
      isIncognito: true,
      icebreakerPrompt: "Find me near the...",
      icebreakerAnswer: "Chaat counter",
    });

    expect(joined.participant.status).toBe("PENDING");
    expect(joined.participant.is_incognito).toBe(true);

    const updated = updateLiveOutfitInStore({
      eventId: DEMO_EVENT_ID,
      userId: DEMO_GUEST_USER_ID,
      liveOutfitStatus: "Wearing navy sherwani • Dance floor",
      attendingFunctions: ["Sangeet", "Reception"],
    });
    expect(updated.live_outfit_status).toContain("navy sherwani");
  });

  it("creates exactly one canonical match on LIKE or COMPLIMENT and gates socials until shared", () => {
    const meeraId = "30000000-0000-4000-8000-000000000002";
    const devikaId = "30000000-0000-4000-8000-000000000009";

    const oneWay = submitSwipeInStore({
      eventId: DEMO_EVENT_ID,
      swiperUserId: DEMO_GUEST_USER_ID,
      swipedUserId: devikaId,
      direction: "LIKE",
    });
    expect(oneWay.matched).toBe(false);

    // Meera sent a COMPLIMENT to Kabir in seed -> Kabir's COMPLIMENT triggers mutual match!
    const mutual = submitSwipeInStore({
      eventId: DEMO_EVENT_ID,
      swiperUserId: DEMO_GUEST_USER_ID,
      swipedUserId: meeraId,
      direction: "COMPLIMENT",
      complimentText: "10/10 emerald lehenga!",
    });
    expect(mutual.matched).toBe(true);
    expect(mutual.match?.partner.instagram_handle).toBeNull();
    expect(mutual.match?.partner.linkedin_url).toBeNull();

    const duplicate = submitSwipeInStore({
      eventId: DEMO_EVENT_ID,
      swiperUserId: DEMO_GUEST_USER_ID,
      swipedUserId: meeraId,
      direction: "LIKE",
    });
    expect(duplicate.match?.match_id).toBe(mutual.match?.match_id);

    const matchId = mutual.match!.match_id;
    sendMessageInStore(matchId, DEMO_GUEST_USER_ID, "Hi Meera! See you at Sangeet!");
    expect(getMessagesForMatch(matchId, meeraId)).toHaveLength(1);
    expect(() => getMessagesForMatch(matchId, devikaId)).toThrow("Forbidden");

    toggleInstagramShareInStore(matchId, meeraId, true);
    const kabirMatches = getMatchesForUser(DEMO_EVENT_ID, DEMO_GUEST_USER_ID);
    const meeraMatch = kabirMatches.find((m) => m.match_id === matchId);
    expect(meeraMatch?.partner.instagram_handle).toBe("meera.spaces");
    expect(meeraMatch?.partner.linkedin_url).toContain("linkedin.com/in/");
  });

  it("enforces Privacy Shield, Incognito toggle, and 1-tap Report/Block auto-hiding", () => {
    const arjunId = "30000000-0000-4000-8000-000000000007";
    const meeraId = "30000000-0000-4000-8000-000000000002";
    const taraId = "30000000-0000-4000-8000-000000000003";

    updatePrivacyShieldInStore({
      eventId: DEMO_EVENT_ID,
      userId: DEMO_GUEST_USER_ID,
      hideFromRelatives: true,
      isIncognito: true,
      blockedPhones: ["9811110002"],
    });

    const feedAfter = getDiscoveryFeedForUser(DEMO_EVENT_ID, DEMO_GUEST_USER_ID);
    expect(feedAfter.some((c) => c.user_id === arjunId)).toBe(false);
    expect(feedAfter.some((c) => c.user_id === meeraId)).toBe(false);
    expect(
      getDiscoveryFeedForUser(DEMO_EVENT_ID, meeraId).some(
        (c) => c.user_id === DEMO_GUEST_USER_ID
      )
    ).toBe(false);

    // Two distinct reports auto-hide target
    const r1 = reportOrBlockUserInStore({
      eventId: DEMO_EVENT_ID,
      reporterUserId: DEMO_GUEST_USER_ID,
      targetUserId: taraId,
      actionType: "REPORT_AND_BLOCK",
      reason: "Spam",
    });
    expect(r1.autoHidden).toBe(false);

    const r2 = reportOrBlockUserInStore({
      eventId: DEMO_EVENT_ID,
      reporterUserId: arjunId,
      targetUserId: taraId,
      actionType: "REPORT_AND_BLOCK",
      reason: "Inappropriate behavior",
    });
    expect(r2.autoHidden).toBe(true);
  });

  it("signs and verifies session tokens securely", () => {
    const token = serializeSession({
      userId: DEMO_GUEST_USER_ID,
      eventId: DEMO_EVENT_ID,
      orgId: null,
      role: "guest",
      exp: Date.now() + 60_000,
    });
    const parsed = parseSessionToken(token);
    expect(parsed?.userId).toBe(DEMO_GUEST_USER_ID);
    expect(parseSessionToken(`${token}tampered`)).toBeNull();
  });

  it("verifies supabase/schema.sql defines all 8 core tables, RLS, and atomic swipe RPC", () => {
    const schemaSql = readFileSync(
      path.join(process.cwd(), "supabase/schema.sql"),
      "utf8"
    );
    const tables = [
      "organizations",
      "events",
      "users",
      "event_participants",
      "swipes",
      "matches",
      "messages",
      "reports",
    ];
    for (const t of tables) {
      expect(schemaSql).toContain(`CREATE TABLE IF NOT EXISTS ${t}`);
      expect(schemaSql).toContain(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY;`);
    }
    expect(schemaSql).toContain("is_approved_participant(event_id)");
    expect(schemaSql).toContain("is_phone_blocked_between(auth.uid(), user_id)");
    expect(schemaSql).toContain("CREATE OR REPLACE FUNCTION submit_swipe(");
    expect(schemaSql).toContain("pg_advisory_xact_lock");
    expect(schemaSql).toContain("CREATE OR REPLACE FUNCTION get_event_analytics(");
  });
});
