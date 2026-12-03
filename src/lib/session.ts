import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export interface AppSession {
  userId: string;
  eventId: string | null;
  orgId: string | null;
  role: "guest" | "planner";
  exp: number;
}

const SESSION_COOKIE_NAME = "shaadispark_session";
const PROTOTYPE_SESSION_FALLBACK = "shaadispark-prototype-dev-session-secret-v1";

function getSessionSecret(): string {
  const envSecret = process.env.QR_SIGNING_SECRET;
  if (envSecret && envSecret.length >= 16) return envSecret;
  return PROTOTYPE_SESSION_FALLBACK;
}

function sign(encoded: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(encoded, "utf8")
    .digest("base64url");
}

export function serializeSession(session: AppSession): string {
  const encoded = Buffer.from(JSON.stringify(session), "utf8").toString(
    "base64url"
  );
  return `${encoded}.${sign(encoded)}`;
}

export function parseSessionToken(token: string | undefined): AppSession | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const encoded = parts[0]!;
  const sig = parts[1]!;
  const expectedSig = sign(encoded);

  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as AppSession;
    if (typeof parsed.exp !== "number" || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<AppSession | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE_NAME)?.value;
  return parseSessionToken(raw);
}

export async function setCurrentSession(session: Omit<AppSession, "exp">) {
  const jar = await cookies();
  const token = serializeSession({
    ...session,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });
  jar.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60,
  });
}

export async function clearCurrentSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE_NAME);
}
