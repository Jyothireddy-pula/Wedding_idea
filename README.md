# ShaadiSpark

Private, event-only wedding matchmaking prototype for India.

This repository currently contains the Phase 1 architecture and initial Supabase schema/RLS migration only. It is not yet a working application; authentication, UI, payment integration, moderation workflows, and end-to-end tests remain future phases.

- [Architecture, assumptions, threat model, and phase status](docs/architecture.md)
- [Initial Supabase migration](supabase/migrations/0001_initial_schema.sql)

Apply the migration to a Supabase project with the standard `auth` and `storage` schemas. Do not expose service-role keys, phone HMAC keys, or payment secrets to browser code. See the architecture document for trust boundaries and current gaps.
