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

export const dob18PlusSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format")
  .refine((val) => isAtLeast18YearsOld(val), {
    message: "You must be at least 18 years old to join",
  });

export const joinEventWithPinSchema = z.object({
  qrSlug: z.string().trim().min(4).max(80).regex(/^[a-z0-9-]+$/),
  eventPin: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit event PIN"),
  phone: phoneSchema,
  otpCode: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP"),
  fullName: z.string().trim().min(2).max(80),
  gender: z.enum(["WOMAN", "MAN", "NON_BINARY"]),
  dob: dob18PlusSchema,
  city: z.string().trim().min(2).max(80),
  profession: z.string().trim().min(2).max(100),
  side: z.enum(["BRIDE", "GROOM"]),
  relationTag: z.string().trim().min(2).max(80),
  attendingFunctions: z.array(z.string().trim().min(2).max(40)).min(1).max(8),
  liveOutfitStatus: z.string().trim().max(160).default(""),
  isIncognito: z.boolean().default(false),
  icebreakerPrompt: z.string().trim().min(3).max(160),
  icebreakerAnswer: z.string().trim().min(1).max(240),
  instagramHandle: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@/, ""))
    .refine((v) => v === "" || /^[A-Za-z0-9._]{1,30}$/.test(v), {
      message: "Instagram handle may only contain letters, numbers, dots, and underscores",
    })
    .optional(),
  linkedinUrl: z
    .string()
    .trim()
    .max(200)
    .refine(
      (v) => v === "" || /^https?:\/\/(www\.)?linkedin\.com\/.+$/i.test(v),
      { message: "Enter a valid LinkedIn profile URL (https://linkedin.com/in/...)" }
    )
    .optional(),
  avatarDataUrl: z.string().max(1_500_000).optional(),
  selfieVerified: z.literal(true, {
    errorMap: () => ({ message: "Selfie verification is required" }),
  }),
});

export const updateLiveOutfitSchema = z.object({
  eventId: z.string().uuid(),
  liveOutfitStatus: z.string().trim().max(160),
  attendingFunctions: z.array(z.string().trim().min(2).max(40)).min(1).max(8).optional(),
});

export const submitSwipeSchema = z.object({
  eventId: z.string().uuid(),
  swipedUserId: z.string().uuid(),
  direction: z.enum(["LIKE", "PASS", "COMPLIMENT"]),
  complimentText: z.string().trim().max(200).optional(),
});

export const sendMessageSchema = z.object({
  matchId: z.string().uuid(),
  content: z.string().trim().min(1).max(1000),
});

export const reportOrBlockUserSchema = z.object({
  eventId: z.string().uuid(),
  targetUserId: z.string().uuid(),
  actionType: z.enum(["BLOCK", "REPORT_AND_BLOCK"]),
  reason: z.string().trim().min(3).max(400).default("Reported by guest"),
});

export const createEventSchema = z.object({
  coupleNames: z.string().trim().min(3).max(140),
  venueName: z.string().trim().min(2).max(140),
  city: z.string().trim().min(2).max(80),
  planTier: z.enum(["INTIMATE", "GRAND", "ROYAL"]).default("GRAND"),
  geoFenceRadiusM: z.number().int().min(50).max(10000).nullable().optional(),
  venueLat: z.number().min(-90).max(90).nullable().optional(),
  venueLng: z.number().min(-180).max(180).nullable().optional(),
  subEvents: z.array(z.string().trim().min(2).max(40)).min(1).max(8),
  startDate: z.string().datetime(),
  expiresInDays: z.number().int().min(1).max(30).default(7),
  requireApproval: z.boolean().default(false),
  mockRazorpayPaymentId: z.string().trim().max(80).optional(),
});

export const updatePrivacyShieldSchema = z.object({
  eventId: z.string().uuid(),
  hideFromRelatives: z.boolean(),
  isIncognito: z.boolean(),
  blockedPhones: z.array(z.string().trim().min(10).max(18)).max(25),
});
