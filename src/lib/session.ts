import { cookies } from "next/headers";
import {
  parseSessionTokenAsync,
  serializeSessionAsync,
  SESSION_COOKIE_NAME,
  type AppSession,
} from "@/lib/session-edge";

export type { AppSession };
export { parseSessionTokenAsync, serializeSessionAsync };

type SessionInput =
  | Omit<Extract<AppSession, { role: "admin" }>, "exp">
  | Omit<Extract<AppSession, { role: "otp_verified" }>, "exp">
  | Omit<Extract<AppSession, { role: "guest" }>, "exp">;

export async function getCurrentSession(): Promise<AppSession | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE_NAME)?.value;
  return parseSessionTokenAsync(raw);
}

export async function setCurrentSession(session: SessionInput) {
  const jar = await cookies();
  const token = await serializeSessionAsync({
    ...session,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  } as AppSession);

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
