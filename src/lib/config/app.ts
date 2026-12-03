export const APP_CONFIG = {
  appName: process.env.NEXT_PUBLIC_APP_NAME?.trim() || "ShaadiSpark",
  appUrl: process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
  grievanceOfficerName:
    process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME?.trim() ||
    "Privacy Grievance Officer",
  grievanceOfficerEmail:
    process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER_EMAIL?.trim() ||
    "privacy@shaadispark.example",
  retentionDaysAfterWedding: 30,
  minAgeYears: 18,
  maxPhotosPerProfile: 3,
  minPhotosPerProfile: 1,
  autoHideReportThreshold: 3,
  signedPhotoUrlTtlSeconds: 120,
} as const;

export const EVENT_PLANS = {
  basic: {
    id: "basic",
    label: "Basic",
    maxGuests: 200,
    priceInrPaise: 499900, // INR 4,999
    defaultDailyLikeLimit: 20,
  },
  premium: {
    id: "premium",
    label: "Premium",
    maxGuests: 600,
    priceInrPaise: 999900, // INR 9,999
    defaultDailyLikeLimit: 30,
  },
  custom: {
    id: "custom",
    label: "Custom",
    maxGuests: 2000,
    priceInrPaise: 1999900, // INR 19,999 base
    defaultDailyLikeLimit: 35,
  },
} as const;

export type EventPlanId = keyof typeof EVENT_PLANS;

