-- 0002_rls_policies.sql
-- ShaadiSpark: Row Level Security (RLS) predicates and policies
-- Enforces:
--   1. No cross-event reads
--   2. A user cannot see who liked them
--   3. Only the two matched users can read/write a chat
--   4. Blocked & hidden users are mutually invisible
--   5. Organisers cannot read private guest profiles, likes, matches, or chats

-- ============================================================================
-- RLS PREDICATE HELPERS (SECURITY DEFINER to avoid recursive RLS lookups)
-- ============================================================================

CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM users u
    WHERE u.id = auth.uid()
      AND u.global_role = 'super_admin'
      AND u.is_banned = FALSE
      AND u.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION is_not_banned_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM users u
    WHERE u.id = auth.uid()
      AND u.is_banned = FALSE
      AND u.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION is_event_organiser(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM events e
    JOIN organisers o ON o.id = e.organiser_id
    WHERE e.id = p_event_id
      AND o.user_id = auth.uid()
      AND o.status = 'active'
  );
$$;

-- Strictly checks role = 'guest' so host accounts never inherit guest discovery access.
CREATE OR REPLACE FUNCTION is_approved_guest(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM event_members em
    JOIN events e ON e.id = em.event_id
    JOIN users u ON u.id = em.user_id
    WHERE em.event_id = p_event_id
      AND em.user_id = auth.uid()
      AND em.role = 'guest'
      AND em.status = 'approved'
      AND e.status = 'active'
      AND e.expires_at > NOW()
      AND u.is_banned = FALSE
      AND u.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION is_blocked_between(p_user_a UUID, p_user_b UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM blocks b
    WHERE (b.blocker_id = p_user_a AND b.blocked_id = p_user_b)
       OR (b.blocker_id = p_user_b AND b.blocked_id = p_user_a)
  );
$$;

CREATE OR REPLACE FUNCTION is_hidden_between(p_event_id UUID, p_user_a UUID, p_user_b UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM hidden_contacts hc
    JOIN users ua ON ua.id = p_user_a
    JOIN users ub ON ub.id = p_user_b
    WHERE (hc.event_id IS NULL OR hc.event_id = p_event_id)
      AND (
        (hc.owner_user_id = p_user_a AND ub.phone_hash IS NOT NULL AND hc.target_phone_hash = ub.phone_hash)
        OR
        (hc.owner_user_id = p_user_b AND ua.phone_hash IS NOT NULL AND hc.target_phone_hash = ua.phone_hash)
      )
  );
$$;

CREATE OR REPLACE FUNCTION can_view_event_profile(
  p_event_id UUID,
  p_target_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND is_approved_guest(p_event_id)
    AND EXISTS (
      SELECT 1
      FROM event_members target_em
      JOIN users target_u ON target_u.id = target_em.user_id
      WHERE target_em.event_id = p_event_id
        AND target_em.user_id = p_target_user_id
        AND target_em.role = 'guest'
        AND target_em.status = 'approved'
        AND target_u.is_banned = FALSE
        AND target_u.deleted_at IS NULL
    )
    AND NOT is_blocked_between(auth.uid(), p_target_user_id)
    AND NOT is_hidden_between(p_event_id, auth.uid(), p_target_user_id);
$$;

-- ============================================================================
-- ENABLE RLS ON ALL 16 TABLES (DEFAULT DENY)
-- ============================================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE organisers ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_list ENABLE ROW LEVEL SECURITY;
ALTER TABLE hidden_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 1. USERS
-- ============================================================================
CREATE POLICY users_select_self_or_admin
  ON users FOR SELECT
  USING (id = auth.uid() OR is_super_admin());

CREATE POLICY users_insert_self
  ON users FOR INSERT
  WITH CHECK (id = auth.uid() AND global_role = 'user' AND is_banned = FALSE);

CREATE POLICY users_update_self
  ON users FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND global_role = (SELECT u.global_role FROM users u WHERE u.id = auth.uid())
    AND is_banned = (SELECT u.is_banned FROM users u WHERE u.id = auth.uid())
  );

CREATE POLICY users_admin_update
  ON users FOR UPDATE
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

-- ============================================================================
-- 2. ORGANISERS
-- ============================================================================
CREATE POLICY organisers_select_own_or_admin
  ON organisers FOR SELECT
  USING (user_id = auth.uid() OR is_super_admin());

CREATE POLICY organisers_insert_self
  ON organisers FOR INSERT
  WITH CHECK (user_id = auth.uid() AND is_not_banned_user() AND status = 'active');

CREATE POLICY organisers_update_own_or_admin
  ON organisers FOR UPDATE
  USING (user_id = auth.uid() OR is_super_admin())
  WITH CHECK (
    is_super_admin()
    OR (user_id = auth.uid() AND status = (SELECT o.status FROM organisers o WHERE o.id = organisers.id))
  );

-- ============================================================================
-- 3. EVENTS
-- ============================================================================
CREATE POLICY events_select_scoped
  ON events FOR SELECT
  USING (
    is_super_admin()
    OR is_event_organiser(id)
    OR EXISTS (
      SELECT 1 FROM event_members em
      WHERE em.event_id = events.id
        AND em.user_id = auth.uid()
        AND em.status <> 'banned'
    )
  );

CREATE POLICY events_insert_organiser
  ON events FOR INSERT
  WITH CHECK (
    is_not_banned_user()
    AND status IN ('draft', 'pending_payment')
    AND EXISTS (
      SELECT 1 FROM organisers o
      WHERE o.id = events.organiser_id
        AND o.user_id = auth.uid()
        AND o.status = 'active'
    )
  );

-- Organisers can update metadata/close event, but cannot activate unpaid events directly.
CREATE POLICY events_update_organiser_or_admin
  ON events FOR UPDATE
  USING (is_super_admin() OR is_event_organiser(id))
  WITH CHECK (
    is_super_admin()
    OR (
      is_event_organiser(id)
      AND (
        status = (SELECT e.status FROM events e WHERE e.id = events.id)
        OR (
          status = 'closed'
          AND (SELECT e.status FROM events e WHERE e.id = events.id) = 'active'
        )
      )
    )
  );

-- ============================================================================
-- 4. EVENT_MEMBERS
-- ============================================================================
-- Guests see only their own membership row.
-- Organisers see membership status rows to approve/reject pending guests (not private profile/likes/chats).
CREATE POLICY event_members_select_own_organiser_admin
  ON event_members FOR SELECT
  USING (
    user_id = auth.uid()
    OR is_event_organiser(event_id)
    OR is_super_admin()
  );

-- Joining happens via server-verified RPC/API; allow self-insert only into pending states.
CREATE POLICY event_members_insert_self
  ON event_members FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND role = 'guest'
    AND status IN ('pending_onboarding', 'pending_approval')
    AND is_not_banned_user()
  );

CREATE POLICY event_members_update_self_organiser_admin
  ON event_members FOR UPDATE
  USING (user_id = auth.uid() OR is_event_organiser(event_id) OR is_super_admin())
  WITH CHECK (
    is_super_admin()
    OR is_event_organiser(event_id)
    OR (
      user_id = auth.uid()
      AND role = (SELECT em.role FROM event_members em WHERE em.id = event_members.id)
      AND status IN ('paused', 'left', 'approved')
      AND (
        status <> 'approved'
        OR (SELECT em.status FROM event_members em WHERE em.id = event_members.id) IN ('approved', 'paused')
      )
    )
  );

-- ============================================================================
-- 5. PROFILES (Strictly event-scoped, never readable by organisers)
-- ============================================================================
CREATE POLICY profiles_select_self_or_eligible_guest
  ON profiles FOR SELECT
  USING (
    user_id = auth.uid()
    OR is_super_admin()
    OR (
      is_opted_in = TRUE
      AND is_paused = FALSE
      AND is_hidden_moderation = FALSE
      AND moderation_status <> 'rejected'
      AND can_view_event_profile(event_id, user_id)
    )
  );

CREATE POLICY profiles_insert_self_member
  ON profiles FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND is_not_banned_user()
    AND EXISTS (
      SELECT 1 FROM event_members em
      WHERE em.event_id = profiles.event_id
        AND em.user_id = auth.uid()
        AND em.role = 'guest'
        AND em.status <> 'banned'
    )
  );

CREATE POLICY profiles_update_self_or_admin
  ON profiles FOR UPDATE
  USING (user_id = auth.uid() OR is_super_admin())
  WITH CHECK (
    is_super_admin()
    OR (
      user_id = auth.uid()
      AND is_hidden_moderation = (SELECT p.is_hidden_moderation FROM profiles p WHERE p.id = profiles.id)
      AND moderation_status = (SELECT p.moderation_status FROM profiles p WHERE p.id = profiles.id)
      AND report_count = (SELECT p.report_count FROM profiles p WHERE p.id = profiles.id)
    )
  );

CREATE POLICY profiles_delete_self_or_admin
  ON profiles FOR DELETE
  USING (user_id = auth.uid() OR is_super_admin());

-- ============================================================================
-- 6. PHOTOS (Never readable by organisers; server generates short-lived URLs)
-- ============================================================================
CREATE POLICY photos_select_self_or_eligible_guest
  ON photos FOR SELECT
  USING (
    user_id = auth.uid()
    OR is_super_admin()
    OR (
      moderation_status <> 'rejected'
      AND can_view_event_profile(event_id, user_id)
      AND EXISTS (
        SELECT 1 FROM profiles p
        WHERE p.id = photos.profile_id
          AND p.is_opted_in = TRUE
          AND p.is_paused = FALSE
          AND p.is_hidden_moderation = FALSE
      )
    )
  );

CREATE POLICY photos_insert_self
  ON photos FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = photos.profile_id
        AND p.event_id = photos.event_id
        AND p.user_id = auth.uid()
    )
  );

CREATE POLICY photos_update_admin_only
  ON photos FOR UPDATE
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

CREATE POLICY photos_delete_self_or_admin
  ON photos FOR DELETE
  USING (user_id = auth.uid() OR is_super_admin());

-- ============================================================================
-- 7. GUEST_LIST (Organiser manages hashed invitees; guests cannot enumerate)
-- ============================================================================
CREATE POLICY guest_list_select_organiser_or_admin
  ON guest_list FOR SELECT
  USING (is_event_organiser(event_id) OR is_super_admin());

CREATE POLICY guest_list_insert_organiser
  ON guest_list FOR INSERT
  WITH CHECK (is_event_organiser(event_id) AND added_by = auth.uid());

CREATE POLICY guest_list_delete_organiser
  ON guest_list FOR DELETE
  USING (is_event_organiser(event_id) OR is_super_admin());

-- ============================================================================
-- 8. HIDDEN_CONTACTS (Strictly private to owner)
-- ============================================================================
CREATE POLICY hidden_contacts_owner_all
  ON hidden_contacts FOR ALL
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

-- ============================================================================
-- 9. LIKES (User can NEVER see who liked them; organisers see nothing)
-- ============================================================================
CREATE POLICY likes_select_own_sent_only
  ON likes FOR SELECT
  USING (liker_id = auth.uid());

-- All inserts go through cast_like() SECURITY DEFINER RPC to enforce daily limits & atomicity.
CREATE POLICY likes_deny_direct_insert
  ON likes FOR INSERT
  WITH CHECK (FALSE);

CREATE POLICY likes_delete_own
  ON likes FOR DELETE
  USING (liker_id = auth.uid());

-- ============================================================================
-- 10. MATCHES (Only the two matched users can view/update; blocked hides match)
-- ============================================================================
CREATE POLICY matches_select_participants_only
  ON matches FOR SELECT
  USING (
    (auth.uid() = user_low_id OR auth.uid() = user_high_id)
    AND NOT is_blocked_between(user_low_id, user_high_id)
  );

-- Creation occurs solely via cast_like() SECURITY DEFINER RPC.
CREATE POLICY matches_deny_direct_insert
  ON matches FOR INSERT
  WITH CHECK (FALSE);

-- Participants can unmatch, toggle their own phone/IG share flags, or post-expiry retention consent.
CREATE POLICY matches_update_participants
  ON matches FOR UPDATE
  USING (
    (auth.uid() = user_low_id OR auth.uid() = user_high_id)
    AND NOT is_blocked_between(user_low_id, user_high_id)
  )
  WITH CHECK (
    (auth.uid() = user_low_id OR auth.uid() = user_high_id)
    AND NOT is_blocked_between(user_low_id, user_high_id)
  );

-- ============================================================================
-- 11. MESSAGES (Strictly only the two active matched users)
-- ============================================================================
CREATE POLICY messages_select_match_participants
  ON messages FOR SELECT
  USING (
    deleted_at IS NULL
    AND EXISTS (
      SELECT 1 FROM matches m
      JOIN events e ON e.id = m.event_id
      WHERE m.id = messages.match_id
        AND m.event_id = messages.event_id
        AND (m.user_low_id = auth.uid() OR m.user_high_id = auth.uid())
        AND m.status = 'active'
        AND NOT is_blocked_between(m.user_low_id, m.user_high_id)
        AND (
          (e.status = 'active' AND e.expires_at > NOW())
          OR (m.user_low_keep_after_expiry = TRUE AND m.user_high_keep_after_expiry = TRUE)
        )
    )
  );

CREATE POLICY messages_insert_match_participant
  ON messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND is_not_banned_user()
    AND EXISTS (
      SELECT 1 FROM matches m
      JOIN events e ON e.id = m.event_id
      WHERE m.id = messages.match_id
        AND m.event_id = messages.event_id
        AND (m.user_low_id = auth.uid() OR m.user_high_id = auth.uid())
        AND m.status = 'active'
        AND NOT is_blocked_between(m.user_low_id, m.user_high_id)
        AND (
          (e.status = 'active' AND e.expires_at > NOW())
          OR (m.user_low_keep_after_expiry = TRUE AND m.user_high_keep_after_expiry = TRUE)
        )
    )
  );

-- ============================================================================
-- 12. BLOCKS
-- ============================================================================
CREATE POLICY blocks_select_blocker_or_admin
  ON blocks FOR SELECT
  USING (blocker_id = auth.uid() OR is_super_admin());

CREATE POLICY blocks_insert_self
  ON blocks FOR INSERT
  WITH CHECK (blocker_id = auth.uid() AND blocker_id <> blocked_id);

CREATE POLICY blocks_delete_self
  ON blocks FOR DELETE
  USING (blocker_id = auth.uid());

-- ============================================================================
-- 13. REPORTS
-- ============================================================================
CREATE POLICY reports_select_reporter_or_admin
  ON reports FOR SELECT
  USING (reporter_id = auth.uid() OR is_super_admin());

CREATE POLICY reports_insert_approved_guest
  ON reports FOR INSERT
  WITH CHECK (
    reporter_id = auth.uid()
    AND reporter_id <> reported_user_id
    AND is_approved_guest(event_id)
  );

CREATE POLICY reports_update_admin_only
  ON reports FOR UPDATE
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

-- ============================================================================
-- 14. CONSENTS
-- ============================================================================
CREATE POLICY consents_select_self_or_admin
  ON consents FOR SELECT
  USING (user_id = auth.uid() OR is_super_admin());

CREATE POLICY consents_insert_self
  ON consents FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY consents_update_withdraw_self
  ON consents FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- 15. PAYMENTS
-- ============================================================================
CREATE POLICY payments_select_organiser_or_admin
  ON payments FOR SELECT
  USING (
    is_super_admin()
    OR EXISTS (
      SELECT 1 FROM organisers o
      WHERE o.id = payments.organiser_id
        AND o.user_id = auth.uid()
    )
  );

-- Payment writes occur exclusively via server service role / webhook handler.
CREATE POLICY payments_deny_client_writes
  ON payments FOR INSERT
  WITH CHECK (FALSE);

-- ============================================================================
-- 16. AUDIT_LOGS
-- ============================================================================
CREATE POLICY audit_logs_select_admin_or_event_organiser
  ON audit_logs FOR SELECT
  USING (
    is_super_admin()
    OR (event_id IS NOT NULL AND is_event_organiser(event_id))
  );

-- Written via server service role or SECURITY DEFINER triggers/RPCs.
CREATE POLICY audit_logs_deny_client_insert
  ON audit_logs FOR INSERT
  WITH CHECK (FALSE);

-- ============================================================================
-- STORAGE BUCKET (profile-photos: private, signed URLs only)
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'buckets') THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'profile-photos',
      'profile-photos',
      FALSE,
      3145728, -- 3 MiB max compressed photo
      ARRAY['image/jpeg', 'image/webp']
    )
    ON CONFLICT (id) DO UPDATE SET
      public = FALSE,
      file_size_limit = 3145728,
      allowed_mime_types = ARRAY['image/jpeg', 'image/webp'];
  END IF;
END $$;

