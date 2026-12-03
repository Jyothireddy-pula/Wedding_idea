-- 0003_functions_and_triggers.sql
-- ShaadiSpark: Atomic matching RPC, triggers, auto-hide moderation, and organiser aggregate stats.

-- ============================================================================
-- 1. GENERIC UPDATED_AT & EVENT EXPIRY TRIGGERS
-- ============================================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_organisers_updated_at BEFORE UPDATE ON organisers FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_events_updated_at BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_event_members_updated_at BEFORE UPDATE ON event_members FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_matches_updated_at BEFORE UPDATE ON matches FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Automatically enforce 30-day post-wedding expiry when creating/updating ends_at
CREATE OR REPLACE FUNCTION set_event_expiry_30d()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.expires_at IS NULL OR (TG_OP = 'INSERT') THEN
    NEW.expires_at = NEW.ends_at + INTERVAL '30 days';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_events_expiry_30d
  BEFORE INSERT ON events
  FOR EACH ROW
  EXECUTE FUNCTION set_event_expiry_30d();

-- ============================================================================
-- 2. REPORT AUTO-HIDE MODERATION TRIGGER
-- Auto-hides a profile when >= 3 distinct open reports exist in the same event.
-- ============================================================================
CREATE OR REPLACE FUNCTION handle_new_report()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_open_count INTEGER;
BEGIN
  SELECT COUNT(DISTINCT reporter_id)
  INTO v_open_count
  FROM reports
  WHERE event_id = NEW.event_id
    AND reported_user_id = NEW.reported_user_id
    AND status IN ('open', 'under_review');

  UPDATE profiles
  SET
    report_count = v_open_count,
    is_hidden_moderation = CASE WHEN v_open_count >= 3 THEN TRUE ELSE is_hidden_moderation END,
    moderation_status = CASE WHEN v_open_count >= 3 THEN 'flagged' ELSE moderation_status END
  WHERE event_id = NEW.event_id
    AND user_id = NEW.reported_user_id;

  INSERT INTO audit_logs (actor_user_id, event_id, action, target_type, target_id, metadata)
  VALUES (
    NEW.reporter_id,
    NEW.event_id,
    'report_created',
    'user',
    NEW.reported_user_id,
    jsonb_build_object('category', NEW.category, 'open_report_count', v_open_count)
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_reports_after_insert
  AFTER INSERT ON reports
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_report();

-- ============================================================================
-- 3. BLOCK CLEANUP TRIGGER
-- When a block is created, mark any existing match between the users as 'blocked'.
-- ============================================================================
CREATE OR REPLACE FUNCTION handle_new_block()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_low UUID := LEAST(NEW.blocker_id, NEW.blocked_id);
  v_high UUID := GREATEST(NEW.blocker_id, NEW.blocked_id);
BEGIN
  UPDATE matches
  SET status = 'blocked', updated_at = NOW()
  WHERE user_low_id = v_low
    AND user_high_id = v_high
    AND (NEW.event_id IS NULL OR event_id = NEW.event_id);

  INSERT INTO audit_logs (actor_user_id, event_id, action, target_type, target_id, metadata)
  VALUES (
    NEW.blocker_id,
    NEW.event_id,
    'user_blocked',
    'user',
    NEW.blocked_id,
    '{}'::JSONB
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_blocks_after_insert
  AFTER INSERT ON blocks
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_block();

-- ============================================================================
-- 4. MESSAGE TIMESTAMP SYNC TRIGGER
-- ============================================================================
CREATE OR REPLACE FUNCTION handle_new_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE matches
  SET last_message_at = NEW.created_at, updated_at = NOW()
  WHERE id = NEW.match_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_messages_after_insert
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_message();

-- ============================================================================
-- 5. ATOMIC LIKE & MUTUAL MATCH RPC (Race-condition safe)
-- ============================================================================
CREATE OR REPLACE FUNCTION cast_like(
  p_event_id UUID,
  p_liked_id UUID
)
RETURNS TABLE (
  liked BOOLEAN,
  matched BOOLEAN,
  match_id UUID,
  remaining_daily_likes INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_daily_limit INTEGER;
  v_likes_today INTEGER;
  v_low UUID;
  v_high UUID;
  v_reciprocal_exists BOOLEAN := FALSE;
  v_match_id UUID := NULL;
  v_already_liked BOOLEAN := FALSE;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF v_actor = p_liked_id THEN
    RAISE EXCEPTION 'Cannot like yourself';
  END IF;

  -- Verify active approved guest membership and visibility of target
  IF NOT can_view_event_profile(p_event_id, p_liked_id) THEN
    RAISE EXCEPTION 'Target profile is not eligible in this event';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.event_id = p_event_id
      AND p.user_id = v_actor
      AND p.is_opted_in = TRUE
      AND p.is_paused = FALSE
      AND p.is_hidden_moderation = FALSE
  ) THEN
    RAISE EXCEPTION 'Actor profile must be opted-in and active';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.event_id = p_event_id
      AND p.user_id = p_liked_id
      AND p.is_opted_in = TRUE
      AND p.is_paused = FALSE
      AND p.is_hidden_moderation = FALSE
      AND p.moderation_status <> 'rejected'
  ) THEN
    RAISE EXCEPTION 'Target profile is unavailable';
  END IF;

  -- Canonical pair ordering + transaction advisory lock prevents concurrent mutual-like races
  v_low := LEAST(v_actor, p_liked_id);
  v_high := GREATEST(v_actor, p_liked_id);
  PERFORM pg_advisory_xact_lock(
    hashtext(p_event_id::TEXT || ':' || v_low::TEXT || ':' || v_high::TEXT)
  );

  SELECT e.daily_like_limit INTO v_daily_limit
  FROM events e
  WHERE e.id = p_event_id AND e.status = 'active' AND e.expires_at > NOW();

  IF v_daily_limit IS NULL THEN
    RAISE EXCEPTION 'Event is not active';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM likes l
    WHERE l.event_id = p_event_id AND l.liker_id = v_actor AND l.liked_id = p_liked_id
  ) INTO v_already_liked;

  SELECT COUNT(*)
  INTO v_likes_today
  FROM likes l
  WHERE l.event_id = p_event_id
    AND l.liker_id = v_actor
    AND l.created_at >= DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';

  IF NOT v_already_liked THEN
    IF v_likes_today >= v_daily_limit THEN
      RAISE EXCEPTION 'Daily like limit reached (%)', v_daily_limit;
    END IF;

    INSERT INTO likes (event_id, liker_id, liked_id)
    VALUES (p_event_id, v_actor, p_liked_id)
    ON CONFLICT (event_id, liker_id, liked_id) DO NOTHING;

    v_likes_today := v_likes_today + 1;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM likes l
    WHERE l.event_id = p_event_id
      AND l.liker_id = p_liked_id
      AND l.liked_id = v_actor
  ) INTO v_reciprocal_exists;

  IF v_reciprocal_exists THEN
    INSERT INTO matches (event_id, user_low_id, user_high_id, status)
    VALUES (p_event_id, v_low, v_high, 'active')
    ON CONFLICT (event_id, user_low_id, user_high_id) DO NOTHING
    RETURNING id INTO v_match_id;

    IF v_match_id IS NULL THEN
      SELECT m.id INTO v_match_id
      FROM matches m
      WHERE m.event_id = p_event_id AND m.user_low_id = v_low AND m.user_high_id = v_high;
    END IF;
  END IF;

  RETURN QUERY SELECT
    TRUE,
    (v_match_id IS NOT NULL),
    v_match_id,
    GREATEST(0, v_daily_limit - v_likes_today);
END;
$$;

-- ============================================================================
-- 6. ORGANISER AGGREGATE STATS RPC (Zero private guest activity exposed)
-- ============================================================================
CREATE OR REPLACE FUNCTION get_event_aggregate_stats(p_event_id UUID)
RETURNS TABLE (
  total_guests_joined INTEGER,
  pending_approvals INTEGER,
  approved_guests INTEGER,
  opted_in_singles_count INTEGER,
  total_matches_count INTEGER,
  total_messages_count INTEGER
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (is_event_organiser(p_event_id) OR is_super_admin()) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  RETURN QUERY
  SELECT
    (SELECT COUNT(*)::INTEGER FROM event_members em WHERE em.event_id = p_event_id AND em.role = 'guest'),
    (SELECT COUNT(*)::INTEGER FROM event_members em WHERE em.event_id = p_event_id AND em.role = 'guest' AND em.status = 'pending_approval'),
    (SELECT COUNT(*)::INTEGER FROM event_members em WHERE em.event_id = p_event_id AND em.role = 'guest' AND em.status = 'approved'),
    (SELECT COUNT(*)::INTEGER FROM profiles p WHERE p.event_id = p_event_id AND p.is_opted_in = TRUE AND p.is_paused = FALSE),
    (SELECT COUNT(*)::INTEGER FROM matches m WHERE m.event_id = p_event_id),
    (SELECT COUNT(*)::INTEGER FROM messages msg WHERE msg.event_id = p_event_id AND msg.deleted_at IS NULL);
END;
$$;

