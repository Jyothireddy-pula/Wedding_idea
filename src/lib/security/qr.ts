import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export interface QrTokenPayload {
  eventId: string;
  version: number;
  exp: number; // Unix timestamp in seconds
  nonce: string;
}

function getQrSecret(overrideSecret?: string): string {
  const secret = overrideSecret ?? process.env.QR_SIGNING_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("QR_SIGNING_SECRET is missing or too short");
  }
  return secret;
}

function signPayload(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(encodedPayload, "utf8")
    .digest("base64url");
}

/**
 * Generates an HMAC-SHA256 signed, versioned, expiring QR token.
 * Rotating `version` on the event immediately invalidates all prior tokens.
 */
export function createQrToken(
  input: {
    eventId: string;
    version: number;
    expiresAtEpochSec: number;
  },
  overrideSecret?: string
): string {
  const secret = getQrSecret(overrideSecret);
  const payload: QrTokenPayload = {
    eventId: input.eventId,
    version: input.version,
    exp: input.expiresAtEpochSec,
    nonce: randomBytes(8).toString("base64url"),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(encoded, secret);
  return `${encoded}.${sig}`;
}

export type QrVerifyResult =
  | { valid: true; payload: QrTokenPayload }
  | { valid: false; reason: "malformed" | "bad_signature" | "expired" | "version_mismatch" | "event_mismatch" };

export function verifyQrToken(
  token: string,
  expected: {
    eventId: string;
    currentVersion: number;
    nowEpochSec?: number;
  },
  overrideSecret?: string
): QrVerifyResult {
  const secret = getQrSecret(overrideSecret);
  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false, reason: "malformed" };
  }

  const encoded = parts[0]!;
  const providedSig = parts[1]!;
  const expectedSig = signPayload(encoded, secret);

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false, reason: "bad_signature" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return { valid: false, reason: "malformed" };
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    typeof (parsed as QrTokenPayload).eventId !== "string" ||
    typeof (parsed as QrTokenPayload).version !== "number" ||
    typeof (parsed as QrTokenPayload).exp !== "number" ||
    typeof (parsed as QrTokenPayload).nonce !== "string"
  ) {
    return { valid: false, reason: "malformed" };
  }

  const payload = parsed as QrTokenPayload;
  const now = expected.nowEpochSec ?? Math.floor(Date.now() / 1000);

  if (payload.eventId !== expected.eventId) {
    return { valid: false, reason: "event_mismatch" };
  }
  if (payload.version !== expected.currentVersion) {
    return { valid: false, reason: "version_mismatch" };
  }
  if (payload.exp <= now) {
    return { valid: false, reason: "expired" };
  }

  return { valid: true, payload };
}

