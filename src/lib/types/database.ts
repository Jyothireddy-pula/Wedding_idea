export type GlobalRole = "user" | "super_admin";
export type OrganiserStatus = "active" | "suspended";
export type EventPlan = "basic" | "premium" | "custom";
export type EventStatus =
  | "draft"
  | "pending_payment"
  | "active"
  | "closed"
  | "expired"
  | "purged";
export type MemberRole = "guest" | "host";
export type MemberStatus =
  | "pending_onboarding"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "paused"
  | "left"
  | "banned";
export type WeddingSide = "bride" | "groom" | "both";
export type GuestRelation =
  | "friend"
  | "cousin"
  | "colleague"
  | "sibling_friend"
  | "family_friend"
  | "other";
export type Gender = "woman" | "man" | "non_binary";
export type InterestedIn = "women" | "men" | "everyone";
export type ModerationStatus = "pending" | "approved" | "rejected" | "flagged";
export type MatchStatus = "active" | "unmatched" | "blocked";
export type ReportCategory =
  | "harassment"
  | "fake_profile"
  | "inappropriate_photo"
  | "underage_concern"
  | "spam"
  | "other";
export type ReportStatus =
  | "open"
  | "under_review"
  | "resolved_action_taken"
  | "dismissed";
export type ConsentPurpose =
  | "platform_terms"
  | "age_18_plus"
  | "event_matchmaking_dpdp"
  | "photo_processing"
  | "post_event_chat_retention";
export type PaymentStatus =
  | "created"
  | "authorized"
  | "captured"
  | "failed"
  | "refunded";

export interface EventAggregateStats {
  total_guests_joined: number;
  pending_approvals: number;
  approved_guests: number;
  opted_in_singles_count: number;
  total_matches_count: number;
  total_messages_count: number;
}

