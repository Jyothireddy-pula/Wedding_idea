import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  getPhoneLast4,
  hashPhoneE164,
  normalizePhoneE164,
} from "@/lib/security/phone";
import { createQrToken, verifyQrToken } from "@/lib/security/qr";
import {
  createEventSchema,
  isAtLeast18YearsOld,
  joinEventWithPinSchema,
  phoneSchema,
  sendMessageSchema,
  submitSwipeSchema,
} from "@/lib/validation/schemas";

const TEST_PEPPER = "test-pepper-secret-32-chars-minimum";
const TEST_QR_SECRET = "test-qr-secret-32-chars-minimum!!";

describe("Phase 1 — Phone normalization & hashing", () => {
  it("normalizes Indian 10-digit and +91 formats identically", () => {
    expect(normalizePhoneE164("9876543210")).toBe("+919876543210");
    expect(normalizePhoneE164("09876543210")).toBe("+919876543210");
    expect(normalizePhoneE164("+91 98765-43210")).toBe("+919876543210");
    expect(getPhoneLast4("9876543210")).toBe("3210");
  });

  it("supports valid international E.164 numbers and rejects invalid ones", () => {
    expect(normalizePhoneE164("+14155552671")).toBe("+14155552671");
    expect(() => normalizePhoneE164("12345")).toThrow();
    expect(() => normalizePhoneE164("5123456789")).toThrow();
  });

  it("produces deterministic HMAC hashes without exposing plaintext", () => {
    const h1 = hashPhoneE164("9876543210", TEST_PEPPER);
    const h2 = hashPhoneE164("+91 98765 43210", TEST_PEPPER);
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
    expect(h1).not.toContain("9876543210");
  });
});

describe("Phase 1 — Signed, rotatable, expiring QR tokens", () => {
  const eventId = "11111111-1111-4111-8111-111111111111";

  it("creates and verifies a valid QR token", () => {
    const token = createQrToken(
      { eventId, version: 1, expiresAtEpochSec: 2_000_000_000 },
      TEST_QR_SECRET
    );
    const result = verifyQrToken(
      token,
      { eventId, currentVersion: 1, nowEpochSec: 1_900_000_000 },
      TEST_QR_SECRET
    );
    expect(result.valid).toBe(true);
  });

  it("rejects tampered, expired, cross-event, and rotated-version QR tokens", () => {
    const token = createQrToken(
      { eventId, version: 1, expiresAtEpochSec: 2_000_000_000 },
      TEST_QR_SECRET
    );

    // Tampered payload/signature
    const tampered = `${token.slice(0, -2)}AA`;
    expect(
      verifyQrToken(
        tampered,
        { eventId, currentVersion: 1, nowEpochSec: 1_900_000_000 },
        TEST_QR_SECRET
      )
    ).toEqual({ valid: false, reason: "bad_signature" });

    // Expired
    expect(
      verifyQrToken(
        token,
        { eventId, currentVersion: 1, nowEpochSec: 2_000_000_001 },
        TEST_QR_SECRET
      )
    ).toEqual({ valid: false, reason: "expired" });

    // Rotated QR version
    expect(
      verifyQrToken(
        token,
        { eventId, currentVersion: 2, nowEpochSec: 1_900_000_000 },
        TEST_QR_SECRET
      )
    ).toEqual({ valid: false, reason: "version_mismatch" });

    // Wrong event
    expect(
      verifyQrToken(
        token,
        {
          eventId: "22222222-2222-4222-8222-222222222222",
          currentVersion: 1,
          nowEpochSec: 1_900_000_000,
        },
        TEST_QR_SECRET
      )
    ).toEqual({ valid: false, reason: "event_mismatch" });
  });
});

describe("Phase 1 — Zod validation & strict 18+ enforcement", () => {
  it("enforces exact 18th-birthday boundary in UTC", () => {
    const refDate = new Date(Date.UTC(2026, 11, 4)); // 2026-12-04
    expect(isAtLeast18YearsOld("2008-12-04", refDate)).toBe(true);
    expect(isAtLeast18YearsOld("2008-12-05", refDate)).toBe(false);
    expect(isAtLeast18YearsOld("2000-02-29", refDate)).toBe(true);
    expect(isAtLeast18YearsOld("2001-02-29", refDate)).toBe(false);
  });

  it("validates phone, event, profile, and message schemas", () => {
    expect(phoneSchema.parse("9876543210")).toBe("+919876543210");

    const validEvent = createEventSchema.safeParse({
      coupleNames: "Ananya & Rohan's Wedding",
      venueName: "Taj Lake Palace",
      city: "Udaipur",
      planTier: "GRAND",
      geoFenceRadiusM: 350,
      subEvents: ["Mehendi", "Sangeet", "Pheras", "Reception"],
      startDate: "2026-12-10T10:00:00Z",
      expiresInDays: 7,
      requireApproval: false,
    });
    expect(validEvent.success).toBe(true);

    const validJoin = joinEventWithPinSchema.safeParse({
      qrSlug: "rohan-ananya-udaipur",
      eventPin: "241208",
      phone: "9876543210",
      otpCode: "123456",
      fullName: "Meera Kapoor",
      gender: "WOMAN",
      dob: "1998-05-14",
      city: "Bengaluru",
      profession: "Product Designer",
      side: "BRIDE",
      relationTag: "Bride's Cousin",
      attendingFunctions: ["Sangeet", "Pheras"],
      liveOutfitStatus: "Wearing emerald green lehenga • Near the Chaat counter",
      isIncognito: false,
      icebreakerPrompt: "Find me near the...",
      icebreakerAnswer: "Paneer tikka counter",
      instagramHandle: "@meera.designs",
      linkedinUrl: "https://linkedin.com/in/meera",
      selfieVerified: true,
    });
    expect(validJoin.success).toBe(true);
    if (validJoin.success) {
      expect(validJoin.data.instagramHandle).toBe("meera.designs");
    }

    const validSwipe = submitSwipeSchema.safeParse({
      eventId: "11111111-1111-4111-8111-111111111111",
      swipedUserId: "22222222-2222-4222-8222-222222222222",
      direction: "COMPLIMENT",
      complimentText: "10/10 outfit—meet at the bar?",
    });
    expect(validSwipe.success).toBe(true);

    const emptyMsg = sendMessageSchema.safeParse({
      matchId: "11111111-1111-4111-8111-111111111111",
      content: "   ",
    });
    expect(emptyMsg.success).toBe(false);
  });
});

describe("Phase 1 — Database schema & RLS migration integrity", () => {
  const root = process.cwd();
  const schemaSql = readFileSync(
    path.join(root, "supabase/migrations/0001_initial_schema.sql"),
    "utf8"
  );
  const rlsSql = readFileSync(
    path.join(root, "supabase/migrations/0002_rls_policies.sql"),
    "utf8"
  );
  const fnSql = readFileSync(
    path.join(root, "supabase/migrations/0003_functions_and_triggers.sql"),
    "utf8"
  );

  const requiredTables = [
    "users",
    "organisers",
    "events",
    "event_members",
    "profiles",
    "photos",
    "guest_list",
    "hidden_contacts",
    "likes",
    "matches",
    "messages",
    "blocks",
    "reports",
    "consents",
    "payments",
    "audit_logs",
  ];

  it("defines and enables RLS on all 16 required tables", () => {
    for (const table of requiredTables) {
      expect(schemaSql).toMatch(new RegExp(`CREATE TABLE ${table}\\b`));
      expect(rlsSql).toMatch(
        new RegExp(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`)
      );
    }
  });

  it("enforces core privacy & security SQL invariants", () => {
    // Likes never expose incoming likes
    expect(rlsSql).toContain("USING (liker_id = auth.uid())");
    expect(rlsSql).not.toContain("liked_id = auth.uid()");

    // Host accounts cannot inherit guest profile access
    expect(rlsSql).toContain("AND em.role = 'guest'");

    // Canonical match ordering & atomic RPC lock
    expect(schemaSql).toContain("CHECK (user_low_id < user_high_id)");
    expect(fnSql).toContain("pg_advisory_xact_lock");

    // Auto-hide after repeated reports
    expect(fnSql).toContain("WHEN v_open_count >= 3 THEN TRUE");

    // 18+ DB constraint & private storage bucket
    expect(schemaSql).toContain("INTERVAL '18 years'");
    expect(rlsSql).toContain("'profile-photos',\n      FALSE");
  });
});

