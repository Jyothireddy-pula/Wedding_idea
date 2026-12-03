-- ============================================================================
-- ShaadiSpark — Complete PostgreSQL / Supabase Migration (schema.sql)
-- Event-Gated Matchmaking Platform for Indian Weddings
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE subscription_tier_t AS ENUM ('BASIC', 'PREMIUM', 'ENTERPRISE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE wedding_side_t AS ENUM ('BRIDE', 'GROOM');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE participant_status_t AS ENUM ('PENDING', 'APPROVED', 'HIDDEN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE swipe_direction_t AS ENUM ('LIKE', 'PASS');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE gender_t AS ENUM ('WOMAN', 'MAN', 'NON_BINARY');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- 1. ORGANIZATIONS (Wedding planners / agencies)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  contact_email TEXT,
  subscription_tier subscription_tier_t NOT NULL DEFAULT 'BASIC',
  credits INTEGER NOT NULL DEFAULT 3 CHECK (credits >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_organizations_owner ON organizations (owner_user_id);

-- ----------------------------------------------------------------------------
-- 2. EVENTS (Wedding spaces with PIN, QR slug, geo-coords & auto-expiry)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  couple_names TEXT NOT NULL CHECK (char_length(trim(couple_names)) BETWEEN 3 AND 140),
  event_pin CHAR(6) NOT NULL CHECK (event_pin ~ '^\d{6}$'),
  qr_slug TEXT NOT NULL UNIQUE CHECK (qr_slug ~ '^[a-z0-9-]{4,80}$'),
  venue_name TEXT NOT NULL DEFAULT 'Wedding Venue',
  city TEXT NOT NULL DEFAULT 'Udaipur',
  venue_lat DOUBLE PRECISION,
  venue_lng DOUBLE PRECISION,
  sub_events JSONB NOT NULL DEFAULT '["Mehendi", "Sangeet", "Wedding", "Reception"]'::JSONB,
  start_date TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  require_approval BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_events_window CHECK (expires_at > start_date)
);

CREATE INDEX IF NOT EXISTS idx_events_org_id ON events (org_id);
CREATE INDEX IF NOT EXISTS idx_events_slug_active ON events (qr_slug, is_active);

-- ----------------------------------------------------------------------------
-- 3. USERS (Verified guest profiles)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 1 AND 80),
  gender gender_t NOT NULL,
  dob DATE NOT NULL CHECK (dob <= (CURRENT_DATE - INTERVAL '18 years')),
  city TEXT NOT NULL DEFAULT 'Mumbai',
  profession TEXT NOT NULL CHECK (char_length(trim(profession)) BETWEEN 2 AND 100),
  instagram_handle TEXT CHECK (
    instagram_handle IS NULL OR instagram_handle ~ '^[A-Za-z0-9._]{1,30}$'
  ),
  avatar_url TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_phone ON users (phone);

-- ----------------------------------------------------------------------------
-- 4. EVENT_PARTICIPANTS (Event-scoped affiliation, prompts, privacy shield)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  side wedding_side_t NOT NULL,
  relation_tag TEXT NOT NULL CHECK (char_length(trim(relation_tag)) BETWEEN 2 AND 80),
  icebreaker_prompt TEXT NOT NULL CHECK (char_length(trim(icebreaker_prompt)) BETWEEN 3 AND 160),
  icebreaker_answer TEXT NOT NULL CHECK (char_length(trim(icebreaker_answer)) BETWEEN 1 AND 240),
  status participant_status_t NOT NULL DEFAULT 'APPROVED',
  hide_from_relatives BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_phone_hashes TEXT[] NOT NULL DEFAULT '{}',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_participants_event_status ON event_participants (event_id, status, side);
CREATE INDEX IF NOT EXISTS idx_participants_user ON event_participants (user_id);

-- ----------------------------------------------------------------------------
-- 5. SWIPES (Private like/pass + optional Wedding Compliment)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS swipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  swiper_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  swiped_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  direction swipe_direction_t NOT NULL,
  compliment_text TEXT CHECK (compliment_text IS NULL OR char_length(trim(compliment_text)) <= 200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_swipes_no_self CHECK (swiper_id <> swiped_id),
  UNIQUE (event_id, swiper_id, swiped_id)
);

CREATE INDEX IF NOT EXISTS idx_swipes_mutual ON swipes (event_id, swiped_id, swiper_id, direction);

-- ----------------------------------------------------------------------------
-- 6. MATCHES (Canonical user_a_id < user_b_id prevents duplicate matches)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_a_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  instagram_shared_a BOOLEAN NOT NULL DEFAULT FALSE,
  instagram_shared_b BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_matches_canonical CHECK (user_a_id < user_b_id),
  UNIQUE (event_id, user_a_id, user_b_id)
);

CREATE INDEX IF NOT EXISTS idx_matches_event_users ON matches (event_id, user_a_id, user_b_id);

-- ----------------------------------------------------------------------------
-- 7. MESSAGES (Real-time match chat)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_match_time ON messages (match_id, created_at ASC);

-- ============================================================================
-- RLS HELPER FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION is_approved_participant(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM event_participants ep
    JOIN events e ON e.id = ep.event_id
    WHERE ep.event_id = p_event_id
      AND ep.user_id = auth.uid()
      AND ep.status = 'APPROVED'
      AND e.is_active = TRUE
      AND e.expires_at > NOW()
  );
$$;

CREATE OR REPLACE FUNCTION is_org_owner(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM organizations o
    WHERE o.id = p_org_id
      AND o.owner_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION is_event_host(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM events e
    JOIN organizations o ON o.id = e.org_id
    WHERE e.id = p_event_id
      AND o.owner_user_id = auth.uid()
  );
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE swipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- ORGANIZATIONS
DROP POLICY IF EXISTS org_select_owner ON organizations;
CREATE POLICY org_select_owner ON organizations FOR SELECT
  USING (owner_user_id = auth.uid());

DROP POLICY IF EXISTS org_insert_owner ON organizations;
CREATE POLICY org_insert_owner ON organizations FOR INSERT
  WITH CHECK (owner_user_id = auth.uid());

-- EVENTS (Hosts manage own events; approved guests can read active event metadata)
DROP POLICY IF EXISTS events_select_scoped ON events;
CREATE POLICY events_select_scoped ON events FOR SELECT
  USING (
    is_event_host(id)
    OR is_approved_participant(id)
  );

DROP POLICY IF EXISTS events_insert_host ON events;
CREATE POLICY events_insert_host ON events FOR INSERT
  WITH CHECK (is_org_owner(org_id));

DROP POLICY IF EXISTS events_update_host ON events;
CREATE POLICY events_update_host ON events FOR UPDATE
  USING (is_event_host(id))
  WITH CHECK (is_event_host(id));

-- USERS (Guests read own profile + co-attendees in shared approved active events)
DROP POLICY IF EXISTS users_select_scoped ON users;
CREATE POLICY users_select_scoped ON users FOR SELECT
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM event_participants ep_target
      JOIN event_participants ep_viewer ON ep_viewer.event_id = ep_target.event_id
      JOIN events e ON e.id = ep_target.event_id
      WHERE ep_target.user_id = users.id
        AND ep_viewer.user_id = auth.uid()
        AND ep_viewer.status = 'APPROVED'
        AND ep_target.status = 'APPROVED'
        AND e.is_active = TRUE
        AND e.expires_at > NOW()
    )
  );

DROP POLICY IF EXISTS users_upsert_self ON users;
CREATE POLICY users_upsert_self ON users FOR INSERT
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS users_update_self ON users;
CREATE POLICY users_update_self ON users FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- EVENT_PARTICIPANTS (Guests ONLY query participants in events they are APPROVED for)
DROP POLICY IF EXISTS participants_select_scoped ON event_participants;
CREATE POLICY participants_select_scoped ON event_participants FOR SELECT
  USING (
    user_id = auth.uid()
    OR is_event_host(event_id)
    OR (
      status = 'APPROVED'
      AND is_approved_participant(event_id)
    )
  );

DROP POLICY IF EXISTS participants_insert_self ON event_participants;
CREATE POLICY participants_insert_self ON event_participants FOR INSERT
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS participants_update_self_or_host ON event_participants;
CREATE POLICY participants_update_self_or_host ON event_participants FOR UPDATE
  USING (user_id = auth.uid() OR is_event_host(event_id))
  WITH CHECK (user_id = auth.uid() OR is_event_host(event_id));

-- SWIPES (Strictly private to swiper; hosts & targets cannot see incoming swipes)
DROP POLICY IF EXISTS swipes_select_own ON swipes;
CREATE POLICY swipes_select_own ON swipes FOR SELECT
  USING (swiper_id = auth.uid());

DROP POLICY IF EXISTS swipes_insert_own ON swipes;
CREATE POLICY swipes_insert_own ON swipes FOR INSERT
  WITH CHECK (swiper_id = auth.uid() AND is_approved_participant(event_id));

-- MATCHES (Visible only to the two matched guests; hosts cannot inspect matches)
DROP POLICY IF EXISTS matches_select_participants ON matches;
CREATE POLICY matches_select_participants ON matches FOR SELECT
  USING (user_a_id = auth.uid() OR user_b_id = auth.uid());

DROP POLICY IF EXISTS matches_update_participants ON matches;
CREATE POLICY matches_update_participants ON matches FOR UPDATE
  USING (user_a_id = auth.uid() OR user_b_id = auth.uid())
  WITH CHECK (user_a_id = auth.uid() OR user_b_id = auth.uid());

-- MESSAGES (Strictly only the two matched participants)
DROP POLICY IF EXISTS messages_select_match_only ON messages;
CREATE POLICY messages_select_match_only ON messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM matches m
      WHERE m.id = messages.match_id
        AND (m.user_a_id = auth.uid() OR m.user_b_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS messages_insert_match_only ON messages;
CREATE POLICY messages_insert_match_only ON messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM matches m
      WHERE m.id = messages.match_id
        AND (m.user_a_id = auth.uid() OR m.user_b_id = auth.uid())
    )
  );

-- ============================================================================
-- ATOMIC SWIPE + MUTUAL MATCH DETECTION RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION submit_swipe(
  p_event_id UUID,
  p_swiped_id UUID,
  p_direction swipe_direction_t,
  p_compliment_text TEXT DEFAULT NULL
)
RETURNS TABLE (
  matched BOOLEAN,
  match_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_swiper UUID := auth.uid();
  v_low UUID;
  v_high UUID;
  v_reciprocal BOOLEAN := FALSE;
  v_match_id UUID := NULL;
BEGIN
  IF v_swiper IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF v_swiper = p_swiped_id THEN
    RAISE EXCEPTION 'Cannot swipe yourself';
  END IF;

  IF NOT is_approved_participant(p_event_id) THEN
    RAISE EXCEPTION 'Swiper is not an approved participant in this active event';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM event_participants ep
    WHERE ep.event_id = p_event_id
      AND ep.user_id = p_swiped_id
      AND ep.status = 'APPROVED'
  ) THEN
    RAISE EXCEPTION 'Target user is not an approved participant';
  END IF;

  v_low := LEAST(v_swiper, p_swiped_id);
  v_high := GREATEST(v_swiper, p_swiped_id);

  -- Prevent concurrent mutual-like race condition
  PERFORM pg_advisory_xact_lock(
    hashtext(p_event_id::TEXT || ':' || v_low::TEXT || ':' || v_high::TEXT)
  );

  INSERT INTO swipes (event_id, swiper_id, swiped_id, direction, compliment_text)
  VALUES (p_event_id, v_swiper, p_swiped_id, p_direction, NULLIF(trim(COALESCE(p_compliment_text, '')), ''))
  ON CONFLICT (event_id, swiper_id, swiped_id) DO UPDATE
    SET direction = EXCLUDED.direction,
        compliment_text = COALESCE(EXCLUDED.compliment_text, swipes.compliment_text);

  IF p_direction = 'LIKE' THEN
    SELECT EXISTS (
      SELECT 1 FROM swipes s
      WHERE s.event_id = p_event_id
        AND s.swiper_id = p_swiped_id
        AND s.swiped_id = v_swiper
        AND s.direction = 'LIKE'
    ) INTO v_reciprocal;

    IF v_reciprocal THEN
      INSERT INTO matches (event_id, user_a_id, user_b_id)
      VALUES (p_event_id, v_low, v_high)
      ON CONFLICT (event_id, user_a_id, user_b_id) DO NOTHING
      RETURNING id INTO v_match_id;

      IF v_match_id IS NULL THEN
        SELECT m.id INTO v_match_id
        FROM matches m
        WHERE m.event_id = p_event_id AND m.user_a_id = v_low AND m.user_b_id = v_high;
      END IF;
    END IF;
  END IF;

  RETURN QUERY SELECT (v_match_id IS NOT NULL), v_match_id;
END;
$$;

-- ============================================================================
-- ANONYMIZED EVENT ANALYTICS RPC FOR PLANNERS / HOSTS
-- ============================================================================
CREATE OR REPLACE FUNCTION get_event_analytics(p_event_id UUID)
RETURNS TABLE (
  total_guests_joined INTEGER,
  pending_approvals INTEGER,
  active_singles INTEGER,
  matches_made INTEGER
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_event_host(p_event_id) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  RETURN QUERY
  SELECT
    (SELECT COUNT(*)::INTEGER FROM event_participants ep WHERE ep.event_id = p_event_id),
    (SELECT COUNT(*)::INTEGER FROM event_participants ep WHERE ep.event_id = p_event_id AND ep.status = 'PENDING'),
    (SELECT COUNT(*)::INTEGER FROM event_participants ep WHERE ep.event_id = p_event_id AND ep.status = 'APPROVED'),
    (SELECT COUNT(*)::INTEGER FROM matches m WHERE m.event_id = p_event_id);
END;
$$;
