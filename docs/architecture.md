# ShaadiSpark architecture (Phase 1)

## Status and assumptions

This repository is an empty scaffold. Phase 1 establishes the architecture, initial database boundary, and threat model only; it does not claim that authentication, event management, matchmaking, chat, payments, moderation workflows, or deployment work yet. Implement those in the later phases, with approval between phases.

Assumptions:

- The working name is `ShaadiSpark`, supplied through public configuration rather than embedded in user-facing logic.
- Supabase Auth is the source of verified phone identities. The application stores only a keyed HMAC of a normalized phone number for lookup and hide-me controls; the HMAC key is server-only.
- Every profile and guest membership is scoped to one event. An organiser is represented separately from a guest membership and never receives access to private activity.
- The database is the authorization boundary. Browser clients use the authenticated Supabase role and RLS; trusted server routes use narrowly scoped service-role access for provisioning, moderation, payments, signed uploads, and erasure.
- Event activation follows verified, idempotent payment processing. A signed QR token is only an expiring event join invitation, never proof of identity or approval.
- Events expire 30 days after the wedding. A scheduled trusted server job will expire events and purge data; mutually consenting matches may be retained under a separate documented retention policy.

## System architecture

```text
Guest / organiser / admin browser (installable PWA)
  ├─ Next.js App Router UI; TypeScript; Tailwind + shadcn/ui
  └─ authenticated requests
       ├─ Supabase Auth (phone OTP)
       ├─ Postgres (constraints, matching transaction, RLS)
       ├─ private Supabase Storage (short-lived signed URLs)
       └─ Next.js server routes / trusted jobs
            ├─ Zod validation, rate limits, policy-aware commands
            ├─ Razorpay order creation + verified idempotent webhook
            └─ audit, moderation, expiry, and erasure
```

Realtime subscriptions must use the same match-scoped RLS rules as ordinary reads. Payment webhook secrets, phone HMAC keys, and Supabase service-role credentials stay on the server. Error monitoring must redact phone numbers, message contents, tokens, and payment secrets.

## Intended folder structure

```text
app/
  (guest)/              # onboarding, discovery, matches, chat, privacy
  (organiser)/          # event management, approvals, QR, aggregates
  admin/                # moderation, organiser/payment management
  api/                  # validated server commands and webhooks
components/             # accessible shared UI
lib/
  auth/ db/ validation/ rate-limit/ privacy/
  payments/ moderation/ i18n/
supabase/
  migrations/           # versioned schema and RLS (initial migration included)
  seed.sql              # fictional demo wedding, added with implementation
tests/
  unit/ integration/ e2e/ # Vitest and Playwright as their phases are built
```

## Data and authorization model

The initial migration creates the required entities and core constraints. `event_members` joins a user to an event; `profiles` and all activity reference that membership, with composite foreign keys preventing cross-event references. A match is represented by one canonical ordered member pair and a unique constraint. A like trigger creates that row transactionally when the reverse like exists.

| Data | Guest access | Organiser access | Admin / trusted server |
|---|---|---|---|
| Event | Event metadata only after joining | Own event metadata | Server provisions and changes lifecycle |
| Memberships | Own membership | Guest approval list/status, no private activity | Server provisions; admin as needed |
| Profiles/photos | Own profile; approved, visible, unblocked, mutually preference-compatible same-event profiles | No profile/photo access | Moderation and erasure through trusted routes |
| Likes | Insert own likes; no reads | No access | No general activity view |
| Matches/messages/contact shares | Only own unblocked matches and their chat; contact details only after the owner shares them | No access | Moderation only under audited process |
| Blocks/hidden contacts | Own controls | No access | Trusted enforcement; no unnecessary disclosure |
| Reports | Create own report; no report queue access | No access | Admin moderation queue |
| Payments/audit | No access | Read own event payment status only | Admin / trusted server |

The migration intentionally has no client policies for provisioning, guest-list phone hashes, payment writes, audit-log writes, or moderation decisions. Those operations require validated server routes and service-role credentials. Profile selection omits exact date of birth and the Instagram column; age is derived server-side. A phone or Instagram contact share is match-scoped and can be withdrawn by its owner. Phone values remain in Supabase Auth and are returned only by a trusted route after a phone-share record exists. In particular, RLS on a table does not replace checking event status, user age, consent, rate limits, or preference compatibility in those routes.

## Threat model and controls

| Threat | Phase 1 control / required implementation |
|---|---|
| Forwarded or copied QR grants access | Treat the QR as a signed, short-lived, rotatable invitation only. Require phone OTP, age and consent checks, then list match or host approval before membership approval. |
| Cross-event data access | Event-scoped composite foreign keys, membership-aware RLS, no public database reads. Test with two users across two events before release. |
| Guest/organiser reads likes, matches, or chat outside their authority | No likes SELECT policy; match/message policies require the authenticated participant; organiser policies grant no access to private activity. |
| Blocked/hidden guests discover one another | Shared RLS predicates exclude either-direction blocks and phone-HMAC hide entries. Keep phone normalization/HMAC server-only and use the same predicate in discovery and realtime. |
| Minors or unconsented profiles | Profile creation/visibility is withheld pending server-side 18+ validation and purpose-specific consent; never trust client DOB checks. |
| Duplicate matches under concurrent likes | Transactional like trigger plus canonical pair and unique constraint. Add concurrent integration tests in the matching phase. |
| OTP, join, likes, and messages abuse | Server-side per-identity/event rate limits, bounded payloads, and monitoring are required before these routes are enabled. |
| Leaked photo URLs or metadata | Private bucket; short-lived signed URLs; allowlisted image formats/size; strip EXIF/location before storage; moderation status gates visibility. |
| Forged/replayed payment webhook | Verify Razorpay signature over raw request bytes, use unique provider event/payment identifiers for idempotency, and activate only on verified server-side payment. |
| Insider access or accidental PII logging | Organisers see aggregates/approval state only; admin activity is audited; redact PII and chat from logs; least-privilege service-role routes. |
| Stale data after event | Expiry job closes event after wedding date + 30 days; purge photos and personal data unless both match participants expressly opt into continued chat retention. |
| Privacy-rights or consent failure | Versioned consent records, withdrawal and erasure paths, correction/access workflows, clear notice and grievance contact are required before launch. Have Indian counsel review DPDP Act 2023 / Rules 2025 obligations. |

## Phase 1 exit criteria and gaps

- [x] Architecture, proposed folder structure, initial schema/RLS boundary, and threat model documented.
- [ ] Prove each RLS invariant with database integration tests.
- [ ] Implement application, authentication, server validation/rate limits, storage processing, scheduled expiry/erasure, and operational deployment.
- [ ] Review DPDP notices/retention with counsel and complete OWASP review/load testing.

No end-to-end product flow is implemented by this phase.
