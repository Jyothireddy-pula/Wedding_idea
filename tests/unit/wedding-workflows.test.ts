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
  resetStoreForTests,
  sendMessageInStore,
  submitSwipeInStore,
  toggleInstagramShareInStore,
  updatePrivacyShieldInStore,
} from "@/lib/db/store";
import {
  DEMO_CREDENTIALS,
  DEMO_EVENT_ID,
  DEMO_GUEST_USER_ID,
} from "@/lib/seed";
import { parseSessionToken, serializeSession } from "@/lib/session";

describe("Wedding Matchmaking Prototype — Full Workflows", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("seeds Rohan & Ananya's Udaipur Wedding with 10 diverse Indian guest profiles", () => {
    const analytics = getEventAnalyticsFromStore(DEMO_EVENT_ID);
    expect(analytics.total_guests_joined).toBe(10);
    expect(analytics.bride_side_count).toBeGreaterThanOrEqual(4);
    expect(analytics.groom_side_count).toBeGreaterThanOrEqual(4);
    expect(analytics.matches_made).toBe(1);

    const feed = getDiscoveryFeedForUser(DEMO_EVENT_ID, DEMO_GUEST_USER_ID);
    // 10 total - self(1) - already matched Ishita(1) - PENDING Siddharth(1) = 7 candidates
    expect(feed.length).toBe(7);
  });

  it("enforces PIN verification and Host Approval Mode during onboarding", () => {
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
        icebreakerPrompt: "Find me near the...",
        icebreakerAnswer: "Chaat counter",
      })
    ).toThrow("Incorrect 6-digit event PIN");

    const ev = createEventInStore({
      coupleNames: "Vikram & Diya's Jaipur Wedding",
      venueName: "Rambagh Palace",
      city: "Jaipur",
      subEvents: ["Sangeet", "Wedding"],
      startDate: new Date().toISOString(),
      expiresInDays: 7,
      requireApproval: true,
    });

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
      icebreakerPrompt: "Find me near the...",
      icebreakerAnswer: "Chaat counter",
    });

    expect(joined.participant.status).toBe("PENDING");
  });

  it("creates exactly one canonical match on mutual swipe and keeps Instagram hidden until shared", () => {
    const meeraId = "30000000-0000-4000-8000-000000000002";
    const devikaId = "30000000-0000-4000-8000-000000000009";

    // One-way swipe on Devika -> no match
    const oneWay = submitSwipeInStore({
      eventId: DEMO_EVENT_ID,
      swiperUserId: DEMO_GUEST_USER_ID,
      swipedUserId: devikaId,
      direction: "LIKE",
    });
    expect(oneWay.matched).toBe(false);
    expect(oneWay.match).toBeNull();

    // Mutual swipe on Meera (she pre-liked Kabir) -> instant match!
    const mutual = submitSwipeInStore({
      eventId: DEMO_EVENT_ID,
      swiperUserId: DEMO_GUEST_USER_ID,
      swipedUserId: meeraId,
      direction: "LIKE",
      complimentText: "Loved your architectural work!",
    });
    expect(mutual.matched).toBe(true);
    expect(mutual.match).not.toBeNull();
    expect(mutual.match?.partner.instagram_handle).toBeNull();

    // Duplicate swipe does not create a second match
    const duplicate = submitSwipeInStore({
      eventId: DEMO_EVENT_ID,
      swiperUserId: DEMO_GUEST_USER_ID,
      swipedUserId: meeraId,
      direction: "LIKE",
    });
    expect(duplicate.match?.match_id).toBe(mutual.match?.match_id);

    // Chat & Instagram opt-in reveal
    const matchId = mutual.match!.match_id;
    sendMessageInStore(matchId, DEMO_GUEST_USER_ID, "Hi Meera! See you at Sangeet!");
    const msgs = getMessagesForMatch(matchId, meeraId);
    expect(msgs).toHaveLength(1);

    // Unauthorized guest cannot read chat
    expect(() => getMessagesForMatch(matchId, devikaId)).toThrow("Forbidden");

    // Meera toggles Instagram reveal -> Kabir now sees @meera.spaces
    toggleInstagramShareInStore(matchId, meeraId, true);
    const kabirMatches = getMatchesForUser(DEMO_EVENT_ID, DEMO_GUEST_USER_ID);
    const meeraMatch = kabirMatches.find((m) => m.match_id === matchId);
    expect(meeraMatch?.partner.instagram_handle).toBe("meera.spaces");
  });

  it("enforces Privacy Shield (hide from relatives & bidirectional blocked phone numbers)", () => {
    const arjunId = "30000000-0000-4000-8000-000000000007"; // Groom's First Cousin
    const meeraId = "30000000-0000-4000-8000-000000000002"; // +919811110002

    const feedBefore = getDiscoveryFeedForUser(DEMO_EVENT_ID, DEMO_GUEST_USER_ID);
    expect(feedBefore.some((c) => c.user_id === arjunId)).toBe(true);
    expect(feedBefore.some((c) => c.user_id === meeraId)).toBe(true);

    // Kabir enables hideFromRelatives and blocks Meera's phone
    updatePrivacyShieldInStore({
      eventId: DEMO_EVENT_ID,
      userId: DEMO_GUEST_USER_ID,
      hideFromRelatives: true,
      blockedPhones: ["9811110002"],
    });

    const feedAfter = getDiscoveryFeedForUser(DEMO_EVENT_ID, DEMO_GUEST_USER_ID);
    expect(feedAfter.some((c) => c.user_id === arjunId)).toBe(false);
    expect(feedAfter.some((c) => c.user_id === meeraId)).toBe(false);

    // Bidirectional: Meera also cannot see Kabir
    const meeraFeed = getDiscoveryFeedForUser(DEMO_EVENT_ID, meeraId);
    expect(meeraFeed.some((c) => c.user_id === DEMO_GUEST_USER_ID)).toBe(false);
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

  it("verifies supabase/schema.sql defines all 7 core tables, RLS, and atomic swipe RPC", () => {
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
    ];
    for (const t of tables) {
      expect(schemaSql).toContain(`CREATE TABLE IF NOT EXISTS ${t}`);
      expect(schemaSql).toContain(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY;`);
    }
    expect(schemaSql).toContain("is_approved_participant(event_id)");
    expect(schemaSql).toContain("CREATE OR REPLACE FUNCTION submit_swipe(");
    expect(schemaSql).toContain("pg_advisory_xact_lock");
    expect(schemaSql).toContain("CREATE OR REPLACE FUNCTION get_event_analytics(");
  });
});
