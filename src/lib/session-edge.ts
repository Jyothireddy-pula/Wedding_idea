export type AppSession =
  | {
      role: "admin";
      userId: string;
      adminId: string;
      adminEmail: string;
      adminName: string;
      exp: number;
    }
  | {
      role: "otp_verified";
      userId: string;
      phoneNumber: string;
      eventPin: string;
      exp: number;
    }
  | {
      role: "guest";
      userId: string;
      guestId: string;
      eventId: string;
      phoneNumber: string;
      exp: number;
    };

export const SESSION_COOKIE_NAME = "shaadispark_session";
const PROTOTYPE_SESSION_FALLBACK = "shaadispark-prototype-dev-session-secret-v1";

function getSessionSecret(): string {
  const envSecret = process.env.QR_SIGNING_SECRET;
  if (envSecret && envSecret.length >= 16) return envSecret;
  return PROTOTYPE_SESSION_FALLBACK;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function hmacSign(encoded: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getSessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(encoded));
  return toBase64Url(new Uint8Array(sig));
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function serializeSessionAsync(
  session: AppSession
): Promise<string> {
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(session)));
  const sig = await hmacSign(encoded);
  return `${encoded}.${sig}`;
}

export async function parseSessionTokenAsync(
  token: string | undefined
): Promise<AppSession | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const encoded = parts[0]!;
  const sig = parts[1]!;
  const expectedSig = await hmacSign(encoded);
  if (!timingSafeEqualStr(sig, expectedSig)) return null;

  try {
    const json = new TextDecoder().decode(fromBase64Url(encoded));
    const parsed = JSON.parse(json) as AppSession;
    if (typeof parsed.exp !== "number" || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
