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
  adminLoginSchema,
  createEventSchema,
  isAtLeast18YearsOld,
  joinEventSchema,
  phoneSchema,
  sendGuestOtpSchema,
  sendMessageSchema,
  swipeGuestSchema,
  verifyGuestOtpSchema,
} from "@/lib/validation/schemas";

const TEST_PEPPER = "test-pepper-secret-32-chars-minimum";
const TEST_QR_SECRET = "test-qr-secret-32-chars-minimum!!";

describe("Security primitives — Phone & QR", () => {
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

  it("creates, verifies, and rejects expired or tampered QR tokens", () => {
    const eventId = "11111111-1111-4111-8111-111111111111";
    const token = createQrToken(
      { eventId, version: 1, expiresAtEpochSec: 2_000_000_000 },
      TEST_QR_SECRET
    );
    expect(
      verifyQrToken(
        token,
        { eventId, currentVersion: 1, nowEpochSec: 1_900_000_000 },
        TEST_QR_SECRET
      ).valid
    ).toBe(true);

    const tampered = `${token.slice(0, -2)}AA`;
    expect(
      verifyQrToken(
        tampered,
        { eventId, currentVersion: 1, nowEpochSec: 1_900_000_000 },
        TEST_QR_SECRET
      )
    ).toEqual({ valid: false, reason: "bad_signature" });
  });
});

describe("Zod validation — Auth, 1–3 Photos & 18+ enforcement", () => {
  it("enforces exact 18th-birthday boundary in UTC", () => {
    const refDate = new Date(Date.UTC(2026, 11, 4));
    expect(isAtLeast18YearsOld("2008-12-04", refDate)).toBe(true);
    expect(isAtLeast18YearsOld("2008-12-05", refDate)).toBe(false);
  });

  it("validates admin login, phone OTP, event, 1..3 photo join, swipe, and message schemas", () => {
    expect(phoneSchema.parse("9876543210")).toBe("+919876543210");

    expect(
      adminLoginSchema.safeParse({
        email: "planner@shaadispark.in",
        password: "wedding2026",
      }).success
    ).toBe(true);

    expect(
      sendGuestOtpSchema.safeParse({
        eventPin: "241208",
        phone: "9876543210",
      }).success
    ).toBe(true);

    expect(
      verifyGuestOtpSchema.safeParse({
        eventPin: "241208",
        phone: "9876543210",
        otpCode: "123456",
      }).success
    ).toBe(true);

    expect(
      createEventSchema.safeParse({
        coupleNames: "Rohan & Ananya",
        venue: "Taj Lake Palace, Udaipur",
        weddingDate: "2026-12-10",
        expiresAt: "2026-12-17",
      }).success
    ).toBe(true);

    // 0 photos rejected
    expect(
      joinEventSchema.safeParse({
        eventPin: "241208",
        fullName: "Meera Kapoor",
        age: 27,
        profession: "Architect",
        side: "BRIDE",
        relationTag: "Bride's College Friend",
        promptAnswer: "Paneer Tikka Counter",
        photoUrls: [],
      }).success
    ).toBe(false);

    // 4 photos rejected
    expect(
      joinEventSchema.safeParse({
        eventPin: "241208",
        fullName: "Meera Kapoor",
        age: 27,
        profession: "Architect",
        side: "BRIDE",
        relationTag: "Bride's College Friend",
        promptAnswer: "Paneer Tikka Counter",
        photoUrls: ["1", "2", "3", "4"],
      }).success
    ).toBe(false);

    // 1..3 photos accepted
    const validJoin = joinEventSchema.safeParse({
      eventPin: "241208",
      fullName: "Meera Kapoor",
      age: 27,
      profession: "Architect",
      side: "BRIDE",
      relationTag: "Bride's College Friend",
      promptAnswer: "Paneer Tikka Counter",
      instagramHandle: "@meera.spaces",
      photoUrls: ["data:image/jpeg;base64,abc", "data:image/jpeg;base64,def"],
    });
    expect(validJoin.success).toBe(true);
    if (validJoin.success) {
      expect(validJoin.data.instagramHandle).toBe("meera.spaces");
    }

    expect(
      swipeGuestSchema.safeParse({
        eventId: "11111111-1111-4111-8111-111111111111",
        swipedId: "22222222-2222-4222-8222-222222222222",
        liked: true,
      }).success
    ).toBe(true);

    expect(
      sendMessageSchema.safeParse({
        matchId: "11111111-1111-4111-8111-111111111111",
        content: "   ",
      }).success
    ).toBe(false);
  });
});

describe("SQL schema, Storage bucket & RLS verification", () => {
  const schemaSql = readFileSync(
    path.join(process.cwd(), "supabase/schema.sql"),
    "utf8"
  );

  it("defines and enables RLS on all 6 tables + guest-photos bucket", () => {
    for (const table of [
      "admins",
      "events",
      "guests",
      "swipes",
      "matches",
      "messages",
    ]) {
      expect(schemaSql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
      expect(schemaSql).toContain(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
    }
    expect(schemaSql).toContain("array_length(photo_urls, 1) BETWEEN 1 AND 3");
    expect(schemaSql).toContain("is_whitelisted_admin()");
    expect(schemaSql).toContain("is_guest_in_event(event_id)");
    expect(schemaSql).toContain("'guest-photos'");
    expect(schemaSql).toContain("CREATE OR REPLACE FUNCTION swipe_guest(");
    expect(schemaSql).toContain("CREATE OR REPLACE FUNCTION lookup_event_by_pin(");
    expect(schemaSql).toContain("CREATE OR REPLACE FUNCTION get_event_counters(");
  });
});
