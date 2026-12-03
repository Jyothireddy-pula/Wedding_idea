# ShaadiSpark — System Architecture & Folder Structure (Phase 1)

## 1. Overview
**ShaadiSpark** (brand name configurable via `NEXT_PUBLIC_APP_NAME`) is an invite-only, temporary, event-scoped matchmaking Progressive Web App (PWA) for Indian weddings. Each wedding is an isolated community with strict tenant (`event_id`) boundaries, zero public discovery, and explicit DPDP Act 2023 / Rules 2025 compliance.

## 2. Core Architectural Principles
1. **Event-Scoped Isolation (Hard Multi-Tenancy):** Every guest identity (`profiles`, `photos`, `likes`, `matches`, `messages`, `guest_list`) is strictly scoped to `event_id` and enforced in PostgreSQL Row Level Security (RLS). Joining Event A never exposes data from Event B.
2. **Defense-in-Depth Access Control:**
   - A QR code carries an HMAC-SHA256 signed, versioned, expiring token (`event_id`, `v`, `exp`, `nonce`). Rotating the QR version in `events` immediately invalidates all previously printed or forwarded QR images.
   - Possession of a valid QR token only reaches the event landing & OTP flow; it **never** grants discovery access by itself.
   - Verified phone numbers (via Supabase Auth Phone OTP) are normalized to E.164 and HMAC-hashed (`PHONE_HASH_PEPPER`) server-side to check `guest_list`. Matches auto-approve; non-listed guests enter `pending_approval` until the host approves.
3. **Privacy-by-Default & Zero Organiser Snooping:**
   - Profiles start with `is_opted_in = false` and remain invisible until explicit opt-in, 18+ verification, and DPDP consent.
   - Organisers can approve pending guests (seeing only first name, side, relation, and last 4 phone digits) and read **aggregate** counts via a `SECURITY DEFINER` RPC. Organisers have **zero** RLS read access to `profiles`, `photos`, `likes`, `matches`, `messages`, or `hidden_contacts`.
   - `likes` are write-private: a user can read only `liker_id = auth.uid()`, never `liked_id = auth.uid()`. There is no "who liked you" surface at the API or DB level.
4. **Atomic Matching & Idempotency:**
   - Mutual likes create **at most one** `matches` row via canonical ordering (`user_low_id < user_high_id`), a unique index `(event_id, user_low_id, user_high_id)`, and an atomic PostgreSQL RPC (`cast_like`) using transaction-scoped advisory locks.
   - Razorpay webhook processing is idempotent via unique constraints on `webhook_event_id` and `razorpay_order_id`.
5. **Weak-Network Mobile Performance:**
   - Mobile-first (360px+) PWA with App Router RSC shell, strict image size limits, client/server EXIF stripping & WebP/JPEG compression, lazy image loading, short-lived signed Storage URLs, and optimistic/offline-aware states.

## 3. High-Level Component Architecture

```text
[Guest / Organiser / Admin Mobile Browser (PWA)]
       │
       ├── HTTPS (Vercel Edge / Next.js App Router)
       │     ├── Public / SSR Routes: /e/[slug] (QR token validation)
       │     ├── Server Actions & API Route Handlers (Zod validated, Rate-limited)
       │     │     ├── /api/events/qr/verify & rotate
       │     │     ├── /api/guest/join & hide-contacts & dpdp-export-erase
       │     │     ├── /api/photos/upload (EXIF strip + resize + private storage)
       │     │     ├── /api/likes (calls atomic cast_like RPC)
       │     │     └── /api/webhooks/razorpay (HMAC signature + idempotent activation)
       │     └── Admin / Organiser Portals (Role-gated server components)
       │
       └── Supabase Platform
             ├── Auth (Phone OTP, JWT claims)
             ├── Postgres + RLS + SECURITY DEFINER RPCs
             ├── Realtime (match notifications & scoped chat channels)
             └── Private Storage (`profile-photos` bucket, signed URLs only)
```

## 4. Folder Structure

```text
Wedding_idea/
├── .env.example                    # Required environment variables (no secrets committed)
├── .github/workflows/              # CI pipeline (added in Phase 7)
├── docs/
│   ├── ARCHITECTURE.md             # System design & module responsibilities
│   ├── THREAT_MODEL.md             # OWASP Top 10 & wedding-specific threat matrix
│   └── DPDP_COMPLIANCE.md          # DPDP Act 2023 & Rules 2025 mapping
├── supabase/
│   ├── config.toml                 # Local Supabase configuration
│   ├── migrations/
│   │   ├── 0001_initial_schema.sql # 16 core tables, constraints, indexes
│   │   ├── 0002_rls_policies.sql   # Row Level Security & helper predicates
│   │   └── 0003_functions_and_triggers.sql # Atomic matching, 18+ checks, auto-hide, stats
│   └── seed.sql                    # Demo wedding seed (fictional guests)
├── src/
│   ├── app/                        # Next.js App Router
│   │   ├── layout.tsx              # Root layout, fonts, theme, PWA metadata
│   │   ├── page.tsx                # Product / organiser entry landing page
│   │   ├── manifest.ts             # Dynamic PWA manifest using configurable brand name
│   │   ├── (guest)/                # Guest onboarding, discovery, matches, chat, privacy
│   │   ├── (organiser)/            # Organiser dashboard, QR poster, approvals, billing
│   │   ├── (admin)/                # Super-admin moderation, reports, payouts, bans
│   │   └── api/                    # Zod-validated API endpoints & webhooks
│   ├── components/
│   │   ├── ui/                     # shadcn/ui primitives (mobile-friendly 44px+ targets)
│   │   ├── guest/                  # Discovery card, match celebration, chat, privacy controls
│   │   ├── organiser/              # QR poster generator, approval queue, stats cards
│   │   └── shared/                 # Loading, empty, error, offline banners, i18n switcher
│   ├── lib/
│   │   ├── config/                 # Brand name, plan tiers, limits, retention constants
│   │   ├── db/                     # Supabase server/browser/admin clients (never expose service key)
│   │   ├── security/               # Phone E.164 + HMAC hash, QR HMAC tokens, rate limiter, EXIF strip
│   │   ├── validation/             # Zod schemas for all server inputs
│   │   ├── i18n/                   # English + Hindi dictionaries
│   │   └── types/                  # Strict TypeScript domain & database types
└── tests/
    ├── unit/                       # Vitest unit tests (validation, crypto, state machines, RLS specs)
    ├── integration/                # DB/RLS & race-condition tests
    ├── e2e/                        # Playwright end-to-end flows
    └── load/                       # 1,000-concurrent-user load test scripts
```

## 5. Key Assumptions
1. **Default Country Code:** 10-digit Indian mobile numbers (`^[6-9]\d{9}$`) normalize to `+91XXXXXXXXXX`; international E.164 numbers (`+<country><number>`) are also accepted for NRI wedding guests.
2. **Phone Hashing:** `guest_list` and `hidden_contacts` store deterministic `HMAC-SHA256(normalized_e164, PHONE_HASH_PEPPER)` so lookups never require storing plaintext contact lists for unjoined invitees or hidden relatives.
3. **Age Verification:** Strictly 18+ verified from `date_of_birth` server-side and in PostgreSQL (`date_of_birth <= CURRENT_DATE - INTERVAL '18 years'`), paired with explicit user attestation. As required by the spec, we never claim identity or background verification beyond phone OTP ownership.
4. **Retention & Expiry:** Events expire 30 days after `ends_at`. A scheduled purge job deletes non-retained data; matched pairs keep chat access after expiry **only** when both `user_low_keep_after_expiry` and `user_high_keep_after_expiry` are `true` (with recorded consent).
5. **Payment Gating:** Events start as `draft` and transition to `active` only after server-side HMAC verification of Razorpay webhooks (`payment.captured` / `order.paid`), or via explicit admin override for `custom` offline contracts.

