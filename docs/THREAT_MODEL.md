# ShaadiSpark — Threat Model & Security Controls (Phase 1)

This threat model covers OWASP Top 10 (2021/2025) risks and Indian-wedding-specific social privacy threats.

## 1. Assets to Protect
- Guest personal data: verified phone numbers, DOB, photos, bios, Instagram handles.
- Social graph & private intent: `likes` (strictly secret), `matches`, `messages`, `hidden_contacts`, `blocks`.
- Event integrity: QR tokens, guest list hashes, host approval workflows.
- Payment & platform integrity: Razorpay webhook authenticity, organiser plan limits, super-admin controls.

## 2. Threat Matrix & Mitigations

| # | Threat | Vector | Impact | Mitigation in ShaadiSpark |
|---|---|---|---|---|
| T1 | **Forwarded / Photographed QR Abuse** | Someone photographs the venue QR standee and shares it on WhatsApp/Instagram. | Uninvited strangers join the wedding community. | 1) QR token is signed & expiring (`exp`, `qr_version`). 2) Host can rotate QR (`qr_version + 1`) instantly. 3) QR alone never grants discovery access: unknown phones are held in `pending_approval` and require host approval. |
| T2 | **Cross-Event Data Leakage (Broken Access Control)** | Guest in Event A queries `profiles`, `photos`, or `matches` from Event B. | Severe privacy breach across unrelated weddings. | Every table carries `event_id`; PostgreSQL RLS enforces active `event_members` membership (`status = 'approved'`) in the same `event_id`. No cross-event discovery exists. |
| T3 | **Organiser / Host Snooping** | Curious bride/groom/planner checks who is single, who liked whom, or reads guest chats. | Social embarrassment, loss of trust. | Organisers have **zero** RLS `SELECT` access on `profiles`, `photos`, `likes`, `matches`, `messages`, `hidden_contacts`. Host approval sees only `first_name`, `side`, `relation`, `phone_last4`. Dashboard calls `get_event_aggregate_stats()` returning integer counts only. |
| T4 | **Like Enumeration / "Who Liked Me" Leak** | User inspects network responses or queries Supabase directly for incoming likes. | Unwanted social pressure at family events. | `likes` RLS allows `SELECT` only when `liker_id = auth.uid()`. Client never receives incoming likes; mutual match is computed atomically inside `SECURITY DEFINER` function `cast_like()`. |
| T5 | **Relative / Ex-Partner Discovery** | A cousin, aunt, or ex attends the same wedding and sees the guest's dating profile. | Family conflict, harassment. | `hidden_contacts` hashes target E.164 phones with `PHONE_HASH_PEPPER`. `is_hidden_between()` hides profiles **bidirectionally** in discovery, likes, and match checks without revealing who hid whom. |
| T6 | **Concurrent Mutual-Like Race Condition** | User A and User B like each other at the exact millisecond, creating duplicate matches or deadlocks. | Broken chat state, duplicate match rows. | `cast_like()` acquires `pg_advisory_xact_lock` ordered by `(event_id, least(u1,u2), greatest(u1,u2))` + unique constraint `(event_id, user_low_id, user_high_id)` on `matches`. |
| T7 | **Underage Access (<18)** | Teenager scans QR at a cousin's wedding and fakes or enters under-18 DOB. | Legal & child safety violation. | Server Zod validation + PostgreSQL `CHECK` constraint enforcing `date_of_birth <= CURRENT_DATE - INTERVAL '18 years'`, explicit 18+ attestation in `consents`, plus dedicated `underage_concern` report trigger. |
| T8 | **EXIF / GPS Metadata & Photo Scraping** | Guest uploads a home selfie with GPS coordinates; attacker hotlinks storage URLs. | Physical location leak, unauthorized photo distribution. | Upload pipeline strips all EXIF/XMP/IPTC metadata and re-encodes images server-side; bucket `profile-photos` is **private**; signed URLs expire in 120 seconds and are issued only to eligible co-attendees. |
| T9 | **OTP / Like / Message Spam & DoS** | Attacker floods OTP requests, likes every profile, or spams chat messages. | SMS billing drain, harassment, DB load. | Sliding-window rate limiting on OTP, joins, likes, and messages; per-event configurable `daily_like_limit`; event `max_guests` cap enforced on join/approval; body length & payload caps. |
| T10 | **Payment Spoofing / Replay** | Attacker calls callback endpoint with fake Razorpay payment ID or replays webhook. | Free unpaid event activation. | Activation happens **only** after verifying Razorpay `X-Razorpay-Signature` (HMAC-SHA256 using `RAZORPAY_WEBHOOK_SECRET`) with `crypto.timingSafeEqual` and deduplicating `webhook_event_id`. |
| T11 | **Harassment / Coordinated Abuse** | Malicious guest sends abusive messages or inappropriate photos. | Guest harm. | Instant Unmatch + Block (`blocks` enforces bidirectional invisibility in RLS and closes active match); Reports auto-hide a profile when distinct open reports reach threshold (`>= 3`) pending Super Admin moderation. |
| T12 | **Post-Event Zombie Data** | Wedding ends, data lingers indefinitely. | DPDP Act storage-limitation violation. | `events.expires_at = ends_at + 30 days`. Automated purge clears non-retained profiles, photos, likes, messages, and guest list hashes. Chats survive past 30 days only on dual explicit opt-in. |

## 3. OWASP Top 10 Alignment
- **A01 Broken Access Control:** RLS default-deny on all 16 tables + server-side session checks + `SECURITY DEFINER` RPCs with explicit `auth.uid()` guards.
- **A02 Cryptographic Failures:** TLS in transit, Supabase encrypted storage at rest, HMAC-SHA256 for phone hashes & QR tokens, `timingSafeEqual` for signature comparisons, zero secrets in `NEXT_PUBLIC_*`.
- **A03 Injection:** Parameterized Supabase queries/RPCs only, strict Zod schemas on every request, React auto-escaping + CSP headers (no `dangerouslySetInnerHTML` for user text).
- **A04 Insecure Design:** Privacy-by-default (`is_opted_in = false`), dual-consent post-event retention, k-minimal host views.
- **A05 Security Misconfiguration:** Strict TypeScript, security headers in `next.config.ts` (CSP, HSTS, X-Frame-Options, Referrer-Policy), private storage buckets.
- **A06 Vulnerable Components:** Lockfile auditing (`npm audit`), minimal dependencies.
- **A07 Identification & Authentication Failures:** Supabase Phone OTP, short-lived JWTs, server-side `getUser()` verification (never trusting unverified cookies/client claims).
- **A08 Software & Data Integrity Failures:** Signed QR tokens, signed Razorpay webhooks, idempotent state transitions.
- **A09 Security Logging & Monitoring:** `audit_logs` records security-relevant events (QR rotation, approvals, blocks, reports, bans, payments, deletions) without logging PII or message bodies.
- **A10 SSRF:** No user-supplied URLs fetched server-side; photo uploads accept raw binary/multipart only, never remote URLs.

