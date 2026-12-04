export type PlanTier = "INTIMATE" | "GRAND" | "ROYAL";
export type WeddingSide = "BRIDE" | "GROOM";
export type ParticipantStatus = "PENDING" | "APPROVED" | "HIDDEN";
export type SwipeDirection = "LIKE" | "PASS" | "COMPLIMENT";
export type GuestGender = "WOMAN" | "MAN" | "NON_BINARY";

export const PLAN_TIERS: Record<
  PlanTier,
  { id: PlanTier; label: string; guestCapLabel: string; maxGuests: number; priceInr: number }
> = {
  INTIMATE: {
    id: "INTIMATE",
    label: "Intimate",
    guestCapLabel: "Up to 150 guests",
    maxGuests: 150,
    priceInr: 4999,
  },
  GRAND: {
    id: "GRAND",
    label: "Grand",
    guestCapLabel: "Up to 500 guests",
    maxGuests: 500,
    priceInr: 9999,
  },
  ROYAL: {
    id: "ROYAL",
    label: "Royal",
    guestCapLabel: "500+ guests",
    maxGuests: 2000,
    priceInr: 17999,
  },
};

export interface Organization {
  id: string;
  owner_user_id: string | null;
  name: string;
  contact_email: string;
  plan_tier: PlanTier;
  event_credits: number;
  created_at: string;
}

export interface WeddingEvent {
  id: string;
  org_id: string;
  couple_names: string;
  sub_events: string[];
  event_pin: string;
  qr_slug: string;
  venue_name: string;
  city: string;
  plan_tier: PlanTier;
  geo_fence_radius_m: number | null;
  venue_lat: number | null;
  venue_lng: number | null;
  start_date: string;
  expires_at: string;
  require_approval: boolean;
  is_active: boolean;
  created_at: string;
}

export interface GuestUser {
  id: string;
  phone: string;
  full_name: string;
  gender: GuestGender;
  dob: string;
  city: string;
  profession: string;
  instagram_handle: string | null;
  linkedin_url: string | null;
  avatar_url: string;
  is_verified: boolean;
  blocked_phones: string[];
  created_at: string;
}

export interface EventParticipant {
  id: string;
  event_id: string;
  user_id: string;
  side: WeddingSide;
  relation_tag: string;
  attending_functions: string[];
  live_outfit_status: string;
  icebreaker_prompt: string;
  icebreaker_answer: string;
  is_incognito: boolean;
  status: ParticipantStatus;
  hide_from_relatives: boolean;
  joined_at: string;
}

export interface SwipeRecord {
  id: string;
  event_id: string;
  swiper_id: string;
  swiped_id: string;
  direction: SwipeDirection;
  compliment_text: string | null;
  created_at: string;
}

export interface MatchRecord {
  id: string;
  event_id: string;
  user_a_id: string;
  user_b_id: string;
  instagram_shared_a: boolean;
  instagram_shared_b: boolean;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  match_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

export interface ReportRecord {
  id: string;
  event_id: string;
  reporter_id: string;
  reported_user_id: string;
  reason: string;
  created_at: string;
}

export interface DiscoveryCandidate {
  user_id: string;
  full_name: string;
  age: number;
  gender: GuestGender;
  city: string;
  profession: string;
  avatar_url: string;
  is_verified: boolean;
  side: WeddingSide;
  relation_tag: string;
  attending_functions: string[];
  live_outfit_status: string;
  icebreaker_prompt: string;
  icebreaker_answer: string;
  is_incognito: boolean;
  compliment_received: string | null;
}

export interface MatchWithProfile {
  match_id: string;
  event_id: string;
  created_at: string;
  partner: {
    user_id: string;
    full_name: string;
    age: number;
    city: string;
    profession: string;
    avatar_url: string;
    side: WeddingSide;
    relation_tag: string;
    attending_functions: string[];
    live_outfit_status: string;
    icebreaker_prompt: string;
    icebreaker_answer: string;
    instagram_handle: string | null;
    linkedin_url: string | null;
  };
  my_instagram_shared: boolean;
  partner_instagram_shared: boolean;
  last_message: ChatMessage | null;
}

export interface EventAnalytics {
  total_guests_joined: number;
  pending_approvals: number;
  active_singles: number;
  matches_made: number;
  bride_side_count: number;
  groom_side_count: number;
}

export interface PendingParticipantCard {
  participant_id: string;
  user_id: string;
  full_name: string;
  side: WeddingSide;
  relation_tag: string;
  phone_last4: string;
  status: ParticipantStatus;
  is_verified: boolean;
  joined_at: string;
}
