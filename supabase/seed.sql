-- seed.sql
-- Fictional demo wedding data for local verification (non-production).
-- Note: In full Supabase Auth environments, auth.users rows are created via Admin API
-- in the TypeScript seed script (added in Phase 2/7) before inserting into public.users.
-- This SQL file provides reference structure for local DB checks.

-- Intentionally left minimal in Phase 1; interactive demo seed script using Supabase Admin API
-- will populate auth.users + public.users + events + fictional guest profiles.
SELECT 'ShaadiSpark Phase 1 schema ready' AS status;

