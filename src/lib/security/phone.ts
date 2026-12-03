import { createHmac } from "node:crypto";

/**
 * Normalizes Indian 10-digit mobile numbers (6-9 start) or international E.164 numbers
 * into strict E.164 format (e.g. +919876543210).
 */
export function normalizePhoneE164(rawInput: string): string {
  const cleaned = rawInput.replace(/[\s()-]/g, "").trim();

  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }

  if (/^0[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned.slice(1)}`;
  }

  if (/^\+91[6-9]\d{9}$/.test(cleaned)) {
    return cleaned;
  }

  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }

  throw new Error("Invalid phone number format");
}

/**
 * Computes a deterministic, non-reversible HMAC-SHA256 phone hash
 * using a server-side pepper for guest_list and hidden_contacts matching.
 */
export function hashPhoneE164(phoneE164: string, pepper?: string): string {
  const secret = pepper ?? process.env.PHONE_HASH_PEPPER;
  if (!secret || secret.length < 16) {
    throw new Error("PHONE_HASH_PEPPER is missing or too short");
  }
  const normalized = normalizePhoneE164(phoneE164);
  return createHmac("sha256", secret).update(normalized, "utf8").digest("hex");
}

export function getPhoneLast4(phoneE164: string): string {
  const normalized = normalizePhoneE164(phoneE164);
  return normalized.slice(-4);
}

