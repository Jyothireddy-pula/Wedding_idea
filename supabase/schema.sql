-- ============================================================================
-- ShaadiSpark — Minimal 5-Table PostgreSQL / Supabase Migration (schema.sql)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE wedding_side_t AS ENUM ('BRIDE', 'GROOM');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- 1. EVENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_names TEXT NOT NULL CHECK (char_length(trim(couple_names)) BETWEEN 3 AND 120),
  venue TEXT NOT NULL CHECK (char_length(trim(venue)) BETWEEN 2 AND 140),
  wedding_date DATE NOT NULL DEFAULT CURRENT_DATE,
  event_pin CHAR(6) NOT NULL UNIQUE CHECK (event_pin ~ '^\d{6}$'),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_pin ON events (event_pin);

-- ----------------------------------------------------------------------------
-- 2. GUESTS (Strictly scoped to event_id)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS guests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID DEFAULT auth.uid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 80),
  age INTEGER NOT NULL CHECK (age BETWEEN 18 AND 99),
  profession TEXT NOT NULL CHECK (char_length(trim(profession)) BETWEEN 2 AND 100),
  side wedding_side_t NOT NULL,
  relation_tag TEXT NOT NULL CHECK (char_length(trim(relation_tag)) BETWEEN 2 AND 80),
  prompt_answer TEXT NOT NULL CHECK (char_length(trim(prompt_answer)) BETWEEN 1 AND 220),
  instagram_handle TEXT CHECK (
    instagram_handle IS NULL OR instagram_handle ~ '^[A-Za-z0-9._]{1,30}$'
  ),
  photo_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_guests_event_side ON guests (event_id, side);
CREATE INDEX IF NOT EXISTS idx_guests_auth_event ON guests (auth_user_id, event_id);

-- ----------------------------------------------------------------------------
-- 3. SWIPES (Private Pass / Like)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS swipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  swiper_id UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  swiped_id UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  liked BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_swipes_no_self CHECK (swiper_id <> swiped_id),
  UNIQUE (event_id, swiper_id, swiped_id)
);

CREATE INDEX IF NOT EXISTS idx_swipes_mutual ON swipes (event_id, swiped_id, swiper_id, liked);

-- ----------------------------------------------------------------------------
-- 4. MATCHES (Canonical guest_a_id < guest_b_id prevents duplicate matches)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  guest_a_id UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  guest_b_id UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_matches_canonical CHECK (guest_a_id < guest_b_id),
  UNIQUE (event_id, guest_a_id, guest_b_id)
);

CREATE INDEX IF NOT EXISTS idx_matches_event_guests ON matches (event_id, guest_a_id, guest_b_id);

-- ----------------------------------------------------------------------------
-- 5. MESSAGES (Real-time 1-on-1 match chat)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_match_time ON messages (match_id, created_at ASC);

-- ============================================================================
-- RLS HELPER FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION current_guest_id_for_event(p_event_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT g.id
  FROM guests g
  JOIN events e ON e.id = g.event_id
  WHERE g.event_id = p_event_id
    AND g.auth_user_id = auth.uid()
    AND e.expires_at > NOW()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION is_guest_in_event(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT current_guest_id_for_event(p_event_id) IS NOT NULL;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE swipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- EVENTS: Guests can only read their own active event
DROP POLICY IF EXISTS events_select_member ON events;
CREATE POLICY events_select_member ON events FOR SELECT
  USING (is_guest_in_event(id));

-- GUESTS: Guests can ONLY see people inside their own event_id
DROP POLICY IF EXISTS guests_select_same_event ON guests;
CREATE POLICY guests_select_same_event ON guests FOR SELECT
  USING (auth_user_id = auth.uid() OR is_guest_in_event(event_id));

DROP POLICY IF EXISTS guests_insert_self ON guests;
CREATE POLICY guests_insert_self ON guests FOR INSERT
  WITH CHECK (auth_user_id = auth.uid());

DROP POLICY IF EXISTS guests_update_self ON guests;
CREATE POLICY guests_update_self ON guests FOR UPDATE
  USING (auth_user_id = auth.uid())
  WITH CHECK (auth_user_id = auth.uid());

-- SWIPES: Strictly private to the swiper (never expose who liked you)
DROP POLICY IF EXISTS swipes_select_own ON swipes;
CREATE POLICY swipes_select_own ON swipes FOR SELECT
  USING (swiper_id = current_guest_id_for_event(event_id));

DROP POLICY IF EXISTS swipes_insert_own ON swipes;
CREATE POLICY swipes_insert_own ON swipes FOR INSERT
  WITH CHECK (swiper_id = current_guest_id_for_event(event_id));

-- MATCHES: Only the two matched guests can read
DROP POLICY IF EXISTS matches_select_participants ON matches;
CREATE POLICY matches_select_participants ON matches FOR SELECT
  USING (
    guest_a_id = current_guest_id_for_event(event_id)
    OR guest_b_id = current_guest_id_for_event(event_id)
  );

-- MESSAGES: Only the two matched guests can read and send
DROP POLICY IF EXISTS messages_select_match_only ON messages;
CREATE POLICY messages_select_match_only ON messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM matches m
      WHERE m.id = messages.match_id
        AND (
          m.guest_a_id = current_guest_id_for_event(m.event_id)
          OR m.guest_b_id = current_guest_id_for_event(m.event_id)
        )
    )
  );

DROP POLICY IF EXISTS messages_insert_match_only ON messages;
CREATE POLICY messages_insert_match_only ON messages FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM matches m
      WHERE m.id = messages.match_id
        AND sender_id = current_guest_id_for_event(m.event_id)
        AND (m.guest_a_id = sender_id OR m.guest_b_id = sender_id)
    )
  );

-- ============================================================================
-- ATOMIC SWIPE + MUTUAL MATCH RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION swipe_guest(
  p_event_id UUID,
  p_swiped_id UUID,
  p_liked BOOLEAN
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
  v_swiper UUID := current_guest_id_for_event(p_event_id);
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

  IF NOT EXISTS (
    SELECT 1 FROM guests g WHERE g.id = p_swiped_id AND g.event_id = p_event_id
  ) THEN
    RAISE EXCEPTION 'Guest is not in this event';
  END IF;

  v_low := LEAST(v_swiper, p_swiped_id);
  v_high := GREATEST(v_swiper, p_swiped_id);

  PERFORM pg_advisory_xact_lock(
    hashtext(p_event_id::TEXT || ':' || v_low::TEXT || ':' || v_high::TEXT)
  );

  INSERT INTO swipes (event_id, swiper_id, swiped_id, liked)
  VALUES (p_event_id, v_swiper, p_swiped_id, p_liked)
  ON CONFLICT (event_id, swiper_id, swiped_id) DO UPDATE
    SET liked = EXCLUDED.liked;

  IF p_liked THEN
    SELECT EXISTS (
      SELECT 1 FROM swipes s
      WHERE s.event_id = p_event_id
        AND s.swiper_id = p_swiped_id
        AND s.swiped_id = v_swiper
        AND s.liked = TRUE
    ) INTO v_reciprocal;

    IF v_reciprocal THEN
      INSERT INTO matches (event_id, guest_a_id, guest_b_id)
      VALUES (p_event_id, v_low, v_high)
      ON CONFLICT (event_id, guest_a_id, guest_b_id) DO NOTHING
      RETURNING id INTO v_match_id;

      IF v_match_id IS NULL THEN
        SELECT m.id INTO v_match_id
        FROM matches m
        WHERE m.event_id = p_event_id AND m.guest_a_id = v_low AND m.guest_b_id = v_high;
      END IF;
    END IF;
  END IF;

  RETURN QUERY SELECT (v_match_id IS NOT NULL), v_match_id;
END;
$$;
