-- 0001_initial_schema.sql
-- ShaadiSpark: Core multi-tenant wedding matchmaking schema
-- Creates all 16 core tables, enums, constraints, foreign keys, and indexes.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- ENUM TYPES
-- ============================================================================
CREATE TYPE global_role_t AS ENUM ('user', 'super_admin');
CREATE TYPE organiser_status_t AS ENUM ('active', 'suspended');
CREATE TYPE event_plan_t AS ENUM ('basic', 'premium', 'custom');
CREATE TYPE event_status_t AS ENUM ('draft', 'pending_payment', 'active', 'closed', 'expired', 'purged');
CREATE TYPE member_role_t AS ENUM ('guest', 'host');
CREATE TYPE member_status_t AS ENUM (
  'pending_onboarding',
  'pending_approval',
  'approved',
  'rejected',
  'paused',
  'left',
  'banned'
);
CREATE TYPE wedding_side_t AS ENUM ('bride', 'groom', 'both');
CREATE TYPE guest_relation_t AS ENUM (
  'friend',
  'cousin',
  'colleague',
  'sibling_friend',
  'family_friend',
  'other'
);
CREATE TYPE gender_t AS ENUM ('woman', 'man', 'non_binary');
CREATE TYPE interested_in_t AS ENUM ('women', 'men', 'everyone');
CREATE TYPE moderation_status_t AS ENUM ('pending', 'approved', 'rejected', 'flagged');
CREATE TYPE match_status_t AS ENUM ('active', 'unmatched', 'blocked');
CREATE TYPE report_category_t AS ENUM (
  'harassment',
  'fake_profile',
  'inappropriate_photo',
  'underage_concern',
  'spam',
  'other'
);
CREATE TYPE report_status_t AS ENUM ('open', 'under_review', 'resolved_action_taken', 'dismissed');
CREATE TYPE consent_purpose_t AS ENUM (
  'platform_terms',
  'age_18_plus',
  'event_matchmaking_dpdp',
  'photo_processing',
  'post_event_chat_retention'
);
CREATE TYPE payment_status_t AS ENUM ('created', 'authorized', 'captured', 'failed', 'refunded');

-- ============================================================================
-- 1. USERS (1:1 with auth.users)
-- ============================================================================
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone_e164 TEXT UNIQUE,
  phone_hash TEXT UNIQUE,
  phone_last4 CHAR(4),
  global_role global_role_t NOT NULL DEFAULT 'user',
  preferred_locale TEXT NOT NULL DEFAULT 'en' CHECK (preferred_locale IN ('en', 'hi')),
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  ban_reason TEXT,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_phone_hash ON users (phone_hash) WHERE phone_hash IS NOT NULL;
CREATE INDEX idx_users_global_role ON users (global_role);

-- ============================================================================
-- 2. ORGANISERS
-- ============================================================================
CREATE TABLE organisers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 2 AND 100),
  organization_name TEXT CHECK (organization_name IS NULL OR char_length(trim(organization_name)) <= 120),
  contact_email TEXT NOT NULL CHECK (char_length(contact_email) <= 254),
  contact_phone_e164 TEXT,
  status organiser_status_t NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_organisers_user_id ON organisers (user_id);

-- ============================================================================
-- 3. EVENTS
-- ============================================================================
CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organiser_id UUID NOT NULL REFERENCES organisers(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{4,64}$'),
  couple_title TEXT NOT NULL CHECK (char_length(trim(couple_title)) BETWEEN 3 AND 120),
  bride_name TEXT NOT NULL CHECK (char_length(trim(bride_name)) BETWEEN 1 AND 60),
  groom_name TEXT NOT NULL CHECK (char_length(trim(groom_name)) BETWEEN 1 AND 60),
  venue_name TEXT NOT NULL CHECK (char_length(trim(venue_name)) BETWEEN 2 AND 140),
  city TEXT NOT NULL CHECK (char_length(trim(city)) BETWEEN 2 AND 80),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  plan_tier event_plan_t NOT NULL DEFAULT 'basic',
  max_guests INTEGER NOT NULL DEFAULT 200 CHECK (max_guests BETWEEN 10 AND 10000),
  daily_like_limit INTEGER NOT NULL DEFAULT 20 CHECK (daily_like_limit BETWEEN 1 AND 100),
  status event_status_t NOT NULL DEFAULT 'draft',
  qr_token_version INTEGER NOT NULL DEFAULT 1 CHECK (qr_token_version >= 1),
  qr_expires_at TIMESTAMPTZ NOT NULL,
  closed_at TIMESTAMPTZ,
  purged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_events_dates CHECK (ends_at >= starts_at AND expires_at >= ends_at)
);

CREATE INDEX idx_events_organiser_id ON events (organiser_id);
CREATE INDEX idx_events_status_expires ON events (status, expires_at);

-- ============================================================================
-- 4. EVENT_MEMBERS (status, role, side)
-- ============================================================================
CREATE TABLE event_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role member_role_t NOT NULL DEFAULT 'guest',
  status member_status_t NOT NULL DEFAULT 'pending_onboarding',
  side wedding_side_t NOT NULL DEFAULT 'both',
  relation guest_relation_t NOT NULL DEFAULT 'friend',
  display_name_for_host TEXT CHECK (display_name_for_host IS NULL OR char_length(trim(display_name_for_host)) <= 60),
  phone_last4 CHAR(4),
  joined_via TEXT NOT NULL DEFAULT 'qr_scan' CHECK (joined_via IN ('guest_list_auto', 'host_manual', 'qr_scan')),
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  rejected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, user_id)
);

CREATE INDEX idx_event_members_event_status ON event_members (event_id, status);
CREATE INDEX idx_event_members_user_id ON event_members (user_id);

-- ============================================================================
-- 5. PROFILES (per event, invisible by default until opted in)
-- ============================================================================
CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL CHECK (char_length(trim(first_name)) BETWEEN 1 AND 50),
  date_of_birth DATE NOT NULL,
  gender gender_t NOT NULL,
  interested_in interested_in_t NOT NULL,
  side wedding_side_t NOT NULL,
  relation guest_relation_t NOT NULL DEFAULT 'friend',
  city TEXT NOT NULL CHECK (char_length(trim(city)) BETWEEN 2 AND 80),
  profession TEXT NOT NULL CHECK (char_length(trim(profession)) BETWEEN 2 AND 80),
  bio TEXT NOT NULL DEFAULT '' CHECK (char_length(bio) <= 300),
  instagram_handle TEXT CHECK (
    instagram_handle IS NULL OR instagram_handle ~ '^[A-Za-z0-9._]{1,30}$'
  ),
  is_opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  is_paused BOOLEAN NOT NULL DEFAULT FALSE,
  is_hidden_moderation BOOLEAN NOT NULL DEFAULT FALSE,
  moderation_status moderation_status_t NOT NULL DEFAULT 'pending',
  age_verified_18_plus BOOLEAN NOT NULL DEFAULT FALSE,
  report_count INTEGER NOT NULL DEFAULT 0 CHECK (report_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, user_id),
  CONSTRAINT chk_profiles_strictly_18_plus CHECK (
    date_of_birth <= (CURRENT_DATE - INTERVAL '18 years')
  ),
  CONSTRAINT chk_profiles_age_attested CHECK (
    (is_opted_in = FALSE) OR (age_verified_18_plus = TRUE)
  )
);

CREATE INDEX idx_profiles_discovery ON profiles (event_id, is_opted_in, is_paused, is_hidden_moderation, gender, side);
CREATE INDEX idx_profiles_user_id ON profiles (user_id);

-- ============================================================================
-- 6. PHOTOS (1-3 per profile, stored in private bucket)
-- ============================================================================
CREATE TABLE photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL UNIQUE,
  display_order SMALLINT NOT NULL CHECK (display_order BETWEEN 1 AND 3),
  moderation_status moderation_status_t NOT NULL DEFAULT 'pending',
  exif_stripped BOOLEAN NOT NULL DEFAULT TRUE,
  width INTEGER CHECK (width IS NULL OR (width BETWEEN 100 AND 4096)),
  height INTEGER CHECK (height IS NULL OR (height BETWEEN 100 AND 4096)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, display_order)
);

CREATE INDEX idx_photos_profile_order ON photos (profile_id, display_order);
CREATE INDEX idx_photos_moderation ON photos (moderation_status, created_at);

-- ============================================================================
-- 7. GUEST_LIST (hashed phones uploaded by organiser)
-- ============================================================================
CREATE TABLE guest_list (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  phone_hash TEXT NOT NULL,
  phone_last4 CHAR(4),
  guest_label TEXT CHECK (guest_label IS NULL OR char_length(trim(guest_label)) <= 80),
  side wedding_side_t NOT NULL DEFAULT 'both',
  added_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  claimed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, phone_hash)
);

CREATE INDEX idx_guest_list_event_hash ON guest_list (event_id, phone_hash);

-- ============================================================================
-- 8. HIDDEN_CONTACTS ("Hide me from" relatives/exes by hashed phone)
-- ============================================================================
CREATE TABLE hidden_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  target_phone_hash TEXT NOT NULL,
  target_phone_last4 CHAR(4),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_hidden_contacts_scope
  ON hidden_contacts (owner_user_id, COALESCE(event_id, '00000000-0000-0000-0000-000000000000'::UUID), target_phone_hash);
CREATE INDEX idx_hidden_contacts_target_hash ON hidden_contacts (target_phone_hash);

-- ============================================================================
-- 9. LIKES (private; no "who liked you" exposure)
-- ============================================================================
CREATE TABLE likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  liker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  liked_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, liker_id, liked_id),
  CONSTRAINT chk_likes_no_self CHECK (liker_id <> liked_id)
);

CREATE INDEX idx_likes_daily_quota ON likes (event_id, liker_id, created_at DESC);
CREATE INDEX idx_likes_mutual_lookup ON likes (event_id, liked_id, liker_id);

-- ============================================================================
-- 10. MATCHES (canonical ordering guarantees at most 1 match per pair/event)
-- ============================================================================
CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_low_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_high_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status match_status_t NOT NULL DEFAULT 'active',
  unmatched_by UUID REFERENCES users(id) ON DELETE SET NULL,
  user_low_share_phone BOOLEAN NOT NULL DEFAULT FALSE,
  user_high_share_phone BOOLEAN NOT NULL DEFAULT FALSE,
  user_low_share_instagram BOOLEAN NOT NULL DEFAULT FALSE,
  user_high_share_instagram BOOLEAN NOT NULL DEFAULT FALSE,
  user_low_keep_after_expiry BOOLEAN NOT NULL DEFAULT FALSE,
  user_high_keep_after_expiry BOOLEAN NOT NULL DEFAULT FALSE,
  last_message_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_matches_canonical_order CHECK (user_low_id < user_high_id),
  UNIQUE (event_id, user_low_id, user_high_id)
);

CREATE INDEX idx_matches_user_low ON matches (event_id, user_low_id, status);
CREATE INDEX idx_matches_user_high ON matches (event_id, user_high_id, status);

-- ============================================================================
-- 11. MESSAGES (in-app realtime text chat between matched users)
-- ============================================================================
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 1000),
  client_msg_id UUID,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_match_created ON messages (match_id, created_at ASC) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX uq_messages_idempotency ON messages (match_id, sender_id, client_msg_id) WHERE client_msg_id IS NOT NULL;

-- ============================================================================
-- 12. BLOCKS (bidirectional invisibility)
-- ============================================================================
CREATE TABLE blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  blocker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT CHECK (reason IS NULL OR char_length(reason) <= 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_blocks_no_self CHECK (blocker_id <> blocked_id),
  UNIQUE (blocker_id, blocked_id)
);

CREATE INDEX idx_blocks_pair ON blocks (blocker_id, blocked_id);
CREATE INDEX idx_blocks_reverse_pair ON blocks (blocked_id, blocker_id);

-- ============================================================================
-- 13. REPORTS (moderation & auto-hide triggers)
-- ============================================================================
CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id UUID REFERENCES matches(id) ON DELETE SET NULL,
  category report_category_t NOT NULL,
  details TEXT CHECK (details IS NULL OR char_length(details) <= 1000),
  status report_status_t NOT NULL DEFAULT 'open',
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  resolution_notes TEXT CHECK (resolution_notes IS NULL OR char_length(resolution_notes) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_reports_no_self CHECK (reporter_id <> reported_user_id),
  UNIQUE (event_id, reporter_id, reported_user_id, category)
);

CREATE INDEX idx_reports_status_created ON reports (status, created_at ASC);
CREATE INDEX idx_reports_target ON reports (event_id, reported_user_id, status);

-- ============================================================================
-- 14. CONSENTS (DPDP Act 2023 / Rules 2025 consent ledger)
-- ============================================================================
CREATE TABLE consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  purpose consent_purpose_t NOT NULL,
  policy_version TEXT NOT NULL CHECK (char_length(policy_version) BETWEEN 1 AND 32),
  granted BOOLEAN NOT NULL,
  ip_hash TEXT,
  user_agent TEXT CHECK (user_agent IS NULL OR char_length(user_agent) <= 255),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  withdrawn_at TIMESTAMPTZ
);

CREATE INDEX idx_consents_user_event ON consents (user_id, event_id, purpose, granted_at DESC);

-- ============================================================================
-- 15. PAYMENTS (Razorpay orders & idempotent webhook ledger)
-- ============================================================================
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  organiser_id UUID NOT NULL REFERENCES organisers(id) ON DELETE RESTRICT,
  plan_tier event_plan_t NOT NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  currency CHAR(3) NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  razorpay_order_id TEXT NOT NULL UNIQUE,
  razorpay_payment_id TEXT UNIQUE,
  razorpay_signature TEXT,
  webhook_event_id TEXT UNIQUE,
  status payment_status_t NOT NULL DEFAULT 'created',
  raw_webhook_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_organiser ON payments (organiser_id, created_at DESC);
CREATE INDEX idx_payments_event ON payments (event_id, status);

-- ============================================================================
-- 16. AUDIT_LOGS (security & compliance audit trail, zero private chat/likes)
-- ============================================================================
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK (char_length(action) BETWEEN 2 AND 80),
  target_type TEXT NOT NULL CHECK (char_length(target_type) BETWEEN 2 AND 40),
  target_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_event_created ON audit_logs (event_id, created_at DESC);
CREATE INDEX idx_audit_logs_actor_created ON audit_logs (actor_user_id, created_at DESC);

