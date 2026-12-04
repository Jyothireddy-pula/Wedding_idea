import { z } from "zod";
import { normalizePhoneE164 } from "@/lib/security/phone";

export function isAtLeast18YearsOld(dobIsoDate: string, today = new Date()): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobIsoDate);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const birth = new Date(Date.UTC(year, month - 1, day));
  if (
    birth.getUTCFullYear() !== year ||
    birth.getUTCMonth() !== month - 1 ||
    birth.getUTCDate() !== day
  ) {
    return false;
  }
  const cutoffYear = today.getUTCFullYear() - 18;
  const cutoffMonth = today.getUTCMonth();
  const cutoffDay = today.getUTCDate();
  if (year < cutoffYear) return true;
  if (year > cutoffYear) return false;
  if (month - 1 < cutoffMonth) return true;
  if (month - 1 > cutoffMonth) return false;
  return day <= cutoffDay;
}

export const phoneSchema = z
  .string()
  .trim()
  .min(10, "Enter a valid mobile number")
  .max(18, "Phone number is too long")
  .transform((val, ctx) => {
    try {
      return normalizePhoneE164(val);
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid Indian (+91) or international mobile number",
      });
      return z.NEVER;
    }
  });

export const createEventSchema = z
  .object({
    coupleNames: z.string().trim().min(3, "Enter couple names").max(120),
    venue: z.string().trim().min(2, "Enter venue name").max(140),
    weddingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select wedding date"),
    expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select expiry date"),
  })
  .refine((d) => new Date(`${d.expiresAt}T23:59:59Z`) > new Date(`${d.weddingDate}T00:00:00Z`), {
    message: "Expiry date must be after wedding date",
    path: ["expiresAt"],
  });

export const joinEventSchema = z.object({
  eventPin: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit Event PIN"),
  fullName: z.string().trim().min(2, "Enter your name").max(80),
  age: z.coerce.number().int().min(18, "Must be 18+").max(99),
  profession: z.string().trim().min(2, "Enter your profession").max(100),
  side: z.enum(["BRIDE", "GROOM"]),
  relationTag: z.string().trim().min(2, "Enter your connection to the couple").max(80),
  promptAnswer: z.string().trim().min(1, "Answer the prompt").max(220),
  instagramHandle: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@/, ""))
    .refine((v) => v === "" || /^[A-Za-z0-9._]{1,30}$/.test(v), {
      message: "Instagram handle may only contain letters, numbers, dots, and underscores",
    })
    .optional(),
  photoDataUrl: z.string().max(1_500_000).optional(),
});

export const swipeGuestSchema = z.object({
  eventId: z.string().uuid(),
  swipedId: z.string().uuid(),
  liked: z.boolean(),
});

export const sendMessageSchema = z.object({
  matchId: z.string().uuid(),
  content: z.string().trim().min(1).max(1000),
});
